import { randomUUID } from 'node:crypto'

import type { Server, Socket } from 'socket.io'

import { isError, liveCtx, type GameDef, type Player } from '../games/engine.js'
import { markSeen, seenFor } from '../services/seen.service.js'
import { drawCanvas, drawGame } from '../games/draw.js'
import { knowMe } from '../games/knowme.js'
import { mafia } from '../games/mafia.js'
import { trapDash } from '../games/trapdash.js'
import { geoGame } from '../games/geo.js'
import { trivia } from '../games/trivia.js'
import { songQuiz } from '../games/songquiz.js'
import { truthDare } from '../games/truthdare.js'
import { wordle } from '../games/wordle.js'
import { prisma } from '../models/prisma.js'
import { presenceFor } from '../services/presence.service.js'
import { ackFrom } from './ack.js'
import { socketUser } from './presence.gateway.js'
import { report } from '../utils/contain.js'
import { tokenBucket } from '../utils/limiter.js'
import { roomGuard } from './roomAuth.js'

/**
 * Party games for a room — one at a time, everyone in it.
 *
 * Each game is a state machine in src/games; this is only the plumbing around
 * it. It keeps one session per room, applies actions in order, and sends every
 * person watching *their own* view of the state — which is what keeps the
 * asker's cards, the drawer's word and everybody's unrevealed answers on the
 * server where they belong.
 *
 * Sessions live in memory. A game is an evening's thing; what lasts is the
 * result, which is written to the database when a game ends so the memory wall
 * and running scores can find it.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyGame = GameDef<any, any>

const GAMES: Record<string, AnyGame> = {
  [truthDare.id]: truthDare,
  [drawGame.id]: drawGame,
  [knowMe.id]: knowMe,
  [trivia.id]: trivia,
  [songQuiz.id]: songQuiz,
  [mafia.id]: mafia,
  [geoGame.id]: geoGame,
  [trapDash.id]: trapDash,
  [wordle.id]: wordle,
}

/**
 * Games with a shared canvas, and who may draw on it.
 *
 * Strokes are a side channel: they arrive many times a second and only matter
 * to the canvas, so they are relayed directly instead of being folded into the
 * game state and re-published as a personalised view on every pen movement.
 */
const CANVASES: Record<string, { canDraw: (state: never, userId: string) => boolean; key: (state: never) => string }> = {
  [drawGame.id]: drawCanvas as unknown as { canDraw: (state: never, userId: string) => boolean; key: (state: never) => string },
}

type Stroke = { id: string; color: string; size: number; tool: 'pen' | 'eraser' | 'fill' | 'clear'; points: [number, number][] }
const canvases = new Map<string, { key: string; strokes: Stroke[]; redo: Stroke[]; points: number }>()
const MAX_POINTS = 40_000
const COLOR = /^#[0-9a-f]{6}$/i

function canvasFor(roomId: string, key: string) {
  const current = canvases.get(roomId)
  if (current && current.key === key) return current
  const fresh = { key, strokes: [] as Stroke[], redo: [] as Stroke[], points: 0 }
  canvases.set(roomId, fresh)
  return fresh
}

type Session = {
  game: AnyGame
  state: unknown
  /** Which game this is — a rematch of the same game restarts `seq`. */
  id: string
  seq: number
  startedBy: Player
  saved: boolean
  ctx: ReturnType<typeof liveCtx>
  /** Taken out for being away too long. If they open the game again, they are back in it. */
  left: Set<string>
  /** Since when it has been over with nobody looking at the result. */
  forgottenSince: number | null
}

const sessions = new Map<string, Session>()
/** Who is looking at each room's game, so each gets their own view. */
type Watcher = { socket: Socket; userId: string; name: string; /** What they were last sent. */ shown?: string }
const watchers = new Map<string, Map<string, Watcher>>()
/** What the rest of each room was last told about its game. */
const statuses = new Map<string, string>()
/**
 * Who had the game screen open and lost their connection, and when.
 *
 * A dropped connection is not somebody leaving: a phone locks, a signal
 * dips, and a few seconds later the same person is back. Dealing a game in
 * those seconds used to leave them out of it. Anyone who dropped within
 * `RECONNECTING_MS` is treated as still at the table.
 */
const dropped = new Map<string, Map<string, { name: string; at: number }>>()
const RECONNECTING_MS = 60_000
/** Rooms with a game being dealt: fetching its questions can take a while. */
const starting = new Set<string>()

function stopWatching(roomId: string, socketId: string) {
  const room = watchers.get(roomId)
  if (!room) return
  room.delete(socketId)
  if (room.size === 0) watchers.delete(roomId)
}


/**
 * Send somebody their own view of the game — unless it is what they are looking at already.
 *
 * Plenty of what happens at a table changes nothing on most screens: a pin
 * somebody else is still moving, an AI taking its time. In a long game of
 * Mafia that was a third of everything sent.
 */
function show(roomId: string, watcher: Watcher) {
  const session = sessions.get(roomId)
  if (!session) {
    watcher.shown = undefined
    watcher.socket.emit('party:state', { roomId, game: null })
    return
  }
  const view = session.game.view(session.state, watcher.userId)
  const shown = `${session.id} ${JSON.stringify(view)}`
  if (shown === watcher.shown) return
  watcher.shown = shown
  watcher.socket.emit('party:state', {
    roomId,
    game: session.game.id,
    label: session.game.label,
    session: session.id,
    seq: session.seq,
    startedBy: session.startedBy,
    /* Deadlines are server time; this lets a client count down without
       trusting its own clock. */
    serverTime: Date.now(),
    view,
  })
}

function publish(io: Server, roomId: string) {
  const session = sessions.get(roomId)
  const everyone = [...(watchers.get(roomId)?.values() ?? [])]
  const board = session ? CANVASES[session.game.id] : undefined
  if (board) {
    const key = `${session!.id}:${board.key(session!.state as never)}`
    if (canvases.get(roomId)?.key !== key) {
      canvasFor(roomId, key)
      for (const { socket } of everyone) socket.emit('party:canvas', { roomId, key, strokes: [] })
    }
  } else {
    canvases.delete(roomId)
  }
  for (const watcher of everyone) show(roomId, watcher)

  /* The hub and the game picker only need to know something is on. */
  const status = { roomId, game: session?.game.id ?? null, label: session?.game.label ?? null, over: session ? isOver(session) : false }
  const told = JSON.stringify(status)
  if (statuses.get(roomId) === told) return
  if (session) statuses.set(roomId, told)
  else statuses.delete(roomId)
  io.to(roomId).emit('party:status', status)
}

const isOver = (session: Session) => (session.state as { phase?: string }).phase === 'over'

/** Take a finished game off the table. */
function clearTable(io: Server, roomId: string, session: Session) {
  session.ctx.dispose()
  remember(roomId, session)
  sessions.delete(roomId)
  publish(io, roomId)
}

/** Note what this game showed, so the room's next one leads with new things. */
function remember(roomId: string, session: Session | undefined) {
  if (!session?.game.used) return
  void markSeen(roomId, session.game.id, session.game.used(session.state)).catch(() => undefined)
}

async function settle(roomId: string, session: Session) {
  if (session.saved) return
  const result = session.game.over(session.state)
  if (!result) return
  session.saved = true
  session.ctx.dispose()
  remember(roomId, session)
  await prisma.gameResult
    .create({ data: { roomId, game: session.game.id, summary: JSON.stringify(result.summary) } })
    .catch(() => undefined)
}

/** Whatever slow work this state asks for, applied when it is done — if the same game is still on. */
function followUp(io: Server, roomId: string, session: Session) {
  const work = session.game.after?.(roomId, session.state)
  if (!work) return
  for (const later of Array.isArray(work) ? work : [work]) {
    later
      .then((result) => {
        if (result && sessions.get(roomId) === session) apply(io, roomId, null, result.action, result.payload)
      })
      .catch(() => undefined)
  }
}

/**
 * People who left mid-game.
 *
 * Every few seconds, each running game is checked against who is actually in
 * the room (or has the game open). Someone missing for longer than a dropped
 * connection takes to come back is taken out of the game, so a turn never
 * sits waiting on a person who has gone home. Players the game seated itself
 * (Mafia's AIs) are never in the room and are skipped.
 */
const LEAVE_GRACE_MS = RECONNECTING_MS
/** How long a finished game's result waits for somebody to come back and look at it. */
const FORGET_MS = 30 * 60_000
const away = new Map<string, Map<string, number>>()
let sweeping: NodeJS.Timeout | null = null

function sweepLeavers(io: Server, now = Date.now()) {
  for (const roomId of away.keys()) if (!sessions.has(roomId)) away.delete(roomId)
  for (const [roomId, people] of dropped) {
    for (const [id, one] of people) if (now - one.at >= RECONNECTING_MS) people.delete(id)
    if (people.size === 0) dropped.delete(roomId)
  }
  for (const [roomId, session] of sessions) {
    /* One game in trouble must not stop the others being looked after. */
    try {
      sweepRoom(io, roomId, session, now)
      if (!isOver(session) || watchers.has(roomId)) session.forgottenSince = null
      else if (now - (session.forgottenSince ??= now) > FORGET_MS) clearTable(io, roomId, session)
    } catch (cause) {
      report(`could not check who left ${session.game.id}`, cause)
    }
  }
}

function sweepRoom(io: Server, roomId: string, session: Session, now: number) {
  const state = session.state as { phase?: string; players?: { id: string; bot?: unknown }[] }
  if (!session.game.leave || state.phase === 'over' || !Array.isArray(state.players)) {
    away.delete(roomId)
    return
  }
  const here = new Set([...presenceFor(roomId).map((p) => p.userId), ...[...(watchers.get(roomId)?.values() ?? [])].map((w) => w.userId)])
  const gone = away.get(roomId) ?? new Map<string, number>()
  away.set(roomId, gone)
  for (const player of state.players) {
    /* Mafia marks its AIs with a persona number (0 included), Trap Dash with true; a person is unmarked or false. */
    if ((player.bot !== undefined && player.bot !== false) || here.has(player.id)) {
      gone.delete(player.id)
      continue
    }
    const since = gone.get(player.id) ?? now
    gone.set(player.id, since)
    if (now - since < LEAVE_GRACE_MS) continue
    gone.delete(player.id)
    const next = session.game.leave(session.state, player.id, session.ctx)
    if (!next || sessions.get(roomId) !== session) continue
    session.left.add(player.id)
    session.state = next
    session.seq += 1
    publish(io, roomId)
    void settle(roomId, session)
    followUp(io, roomId, session)
  }
}

function apply(io: Server, roomId: string, by: Player | null, action: string, payload: Record<string, unknown>) {
  const session = sessions.get(roomId)
  if (!session) return { error: 'No game is running' }
  const next = session.game.act(session.state, by, action, payload, session.ctx)
  if (isError(next)) return next
  session.state = next
  session.seq += 1
  publish(io, roomId)
  void settle(roomId, session)
  followUp(io, roomId, session)
  return { ok: true }
}

export function attachPartyGateway(io: Server) {
  if (sweeping) clearInterval(sweeping)
  sweeping = setInterval(() => sweepLeavers(io), 5_000)
  sweeping.unref()
  io.on('connection', (socket: Socket) => {
    const state = socketUser(socket)
    if (!state) return
    const self: Player = { id: state.userId, name: state.name }
    const may = roomGuard(socket, self.id)
    /* A person taps a few times a second at most; a flood is a bug or abuse, and must not take the server down. */
    const allowAct = tokenBucket(20, 4_000)
    const allowRaceInput = tokenBucket(60, 4_000)
    const allowGeoPing = tokenBucket(8, 4_000)
    const allowFill = tokenBucket(4, 1_000)
    /* Each of these sends everybody the whole drawing again. */
    const allowEdit = tokenBucket(12, 4_000)
    socket.on('geo:ping', (raw: unknown) => {
      const sent = (raw as { sent?: unknown } | null)?.sent
      if (typeof sent === 'number' && Number.isFinite(sent) && allowGeoPing()) socket.emit('geo:pong', { sent, serverTime: Date.now() })
    })
    const watching = new Set<string>()
    /* Rooms whose game this screen has open, whether or not the server has got as far as letting it watch. */
    const wanted = new Set<string>()

    const unwatch = (roomId: string) => {
      stopWatching(roomId, socket.id)
      watching.delete(roomId)
    }

    socket.on('party:open', async (raw: unknown) => {
      const asked = (raw as { roomId?: unknown } | null)?.roomId
      if (typeof asked !== 'string') return
      wanted.add(asked)
      const roomId = await may(asked)
      if (!roomId) return void wanted.delete(asked)
      /* Closed again, or gone, while that was checked: nothing would ever take them out. */
      if (!socket.connected || !wanted.has(roomId)) return
      const watcher: Watcher = { socket, userId: self.id, name: self.name }
      if (!watchers.has(roomId)) watchers.set(roomId, new Map())
      watchers.get(roomId)!.set(socket.id, watcher)
      dropped.get(roomId)?.delete(self.id)
      watching.add(roomId)

      const session = sessions.get(roomId)
      /* A locked phone or a dead signal long enough to be taken out of the game: straight back in. */
      if (session?.left.delete(self.id)) {
        const back = session.game.join?.(session.state, self, session.ctx)
        if (back && back !== session.state) {
          session.state = back
          session.seq += 1
          publish(io, roomId)
        }
      }
      const existing = canvases.get(roomId)
      if (session && CANVASES[session.game.id] && existing) {
        socket.emit('party:canvas', { roomId, key: existing.key, strokes: existing.strokes, canRedo: existing.redo.length > 0 })
      }
      show(roomId, watcher)
    })

    socket.on('party:close', (raw: unknown) => {
      const roomId = (raw as { roomId?: unknown })?.roomId
      if (typeof roomId !== 'string') return
      wanted.delete(roomId)
      unwatch(roomId)
    })

    socket.on('party:start', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const body = (raw ?? {}) as Record<string, unknown>
      const roomId = await may(body.roomId)
      if (!roomId) return ack({ error: 'Not in this room' })
      const game = typeof body.game === 'string' && Object.hasOwn(GAMES, body.game) ? GAMES[body.game] : undefined
      if (!game) return ack({ error: 'Unknown game' })

      const running = sessions.get(roomId)
      if (running && !isOver(running)) {
        return ack({ error: `${running.game.label} is already going — end it first` })
      }

      /*
       * Everyone standing in the room plays, starter first — and everyone
       * with the game screen open, too. Room presence is rebuilt on every
       * reconnect and every refresh of the room list, so for a moment
       * somebody plainly at the table can be missing from it; dealing at that
       * moment used to leave them watching a game they were meant to be in,
       * with no controls and no word why.
       */
      const here = presenceFor(roomId).map((p) => ({ id: p.userId, name: p.name }))
      const looking = [...(watchers.get(roomId)?.values() ?? [])].map((w) => ({ id: w.userId, name: w.name }))
      const returning = [...(dropped.get(roomId)?.entries() ?? [])]
        .filter(([, d]) => Date.now() - d.at < RECONNECTING_MS)
        .map(([id, d]) => ({ id, name: d.name }))
      const everyone = new Map<string, Player>()
      for (const person of [self, ...here, ...looking, ...returning]) if (!everyone.has(person.id)) everyone.set(person.id, person)
      const players = [...everyone.values()].slice(0, game.maxPlayers)
      const parsed = game.options(body.options)
      if (isError(parsed)) return ack(parsed)
      if (game.id === 'geo' && parsed.mode === 'duel' && parsed.opponent && !players.slice(1).some(p => p.id === parsed.opponent)) {
        return ack({ error: 'That friend is no longer available. Pick someone else for the duel.' })
      }
      const needed = game.minPeople?.(parsed) ?? game.minPlayers
      if (players.length < needed) {
        return ack({ error: `${game.label} needs at least ${needed} ${needed === 1 ? 'person' : 'people'} in the room` })
      }

      /* Dealing can take seconds while questions are fetched. Two people pressing
         start in that time would otherwise set up two games, and pay for both. */
      if (starting.has(roomId)) return ack({ error: 'A game is already being set up here' })
      starting.add(roomId)
      let options: typeof parsed
      let seen: Awaited<ReturnType<typeof seenFor>> | undefined
      try {
        /* The last game here goes on the record before this one reads it — one dropped before its first night was never recorded when it ended. */
        if (running?.game.used) await markSeen(roomId, running.game.id, running.game.used(running.state)).catch(() => undefined)
        options = game.prepare ? await game.prepare(roomId, parsed) : parsed
        if (isError(options)) return ack(options)
        seen = game.used ? await seenFor(roomId, game.id) : undefined
      } finally {
        starting.delete(roomId)
      }

      const previous = sessions.get(roomId)
      previous?.ctx.dispose()
      remember(roomId, previous)
      const ctx = liveCtx(
        (action, payload) => apply(io, roomId, null, action, payload),
        seen,
        () => presenceFor(roomId).map((p) => p.userId),
      )
      const session = {
        game,
        state: game.start(players, options, ctx),
        id: randomUUID(),
        seq: 1,
        startedBy: self,
        saved: false,
        ctx,
        left: new Set<string>(),
        forgottenSince: null,
      }
      sessions.set(roomId, session)
      publish(io, roomId)
      ack({ ok: true })
      followUp(io, roomId, session)

      /* Whatever the game wants to do after it has started, without anyone waiting on it. */
      game.background?.(roomId, options, session.state)
        .then((result) => {
          if (result && sessions.get(roomId) === session) apply(io, roomId, null, result.action, result.payload)
        })
        .catch(() => undefined)
    })

    socket.on('party:act', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const body = (raw ?? {}) as Record<string, unknown>
      const raceInput = body.action === 'input' && typeof body.roomId === 'string' && sessions.get(body.roomId)?.game.id === 'trapdash'
      if (!(raceInput ? allowRaceInput() : allowAct())) return ack({ error: 'Slow down a moment' })
      const roomId = await may(body.roomId)
      if (!roomId || typeof body.action !== 'string') return ack({ error: 'Not in this room' })
      if (body.session && sessions.get(roomId)?.id !== body.session) return ack({ error: 'That move belongs to the previous game' })
      const payload = (typeof body.payload === 'object' && body.payload !== null ? body.payload : {}) as Record<string, unknown>
      ack(apply(io, roomId, self, body.action, payload))
    })

    socket.on('party:join', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const roomId = await may((raw as { roomId?: unknown })?.roomId)
      const session = roomId ? sessions.get(roomId) : undefined
      if (!roomId || !session?.game.join) return ack({ error: 'Nothing to join' })
      const next = session.game.join(session.state, self, session.ctx)
      if (!next) return ack({ error: 'Cannot join this one' })
      session.state = next
      session.seq += 1
      publish(io, roomId)
      ack({ ok: true })
    })

    /** Clear the table, so a different game can start. */
    socket.on('party:dismiss', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const roomId = await may((raw as { roomId?: unknown })?.roomId)
      const session = roomId ? sessions.get(roomId) : undefined
      if (!roomId || !session) return ack({ error: 'Nothing to clear' })
      if (!isOver(session)) return ack({ error: 'End the game before clearing the table' })
      await settle(roomId, session)
      if (sessions.get(roomId) !== session) return ack({ error: 'A new game has already started' })
      clearTable(io, roomId, session)
      ack({ ok: true })
    })

    /* The drawer's pen, relayed to everyone else watching. */
    const drawer = (roomId: string) => {
      const session = sessions.get(roomId)
      const board = session ? CANVASES[session.game.id] : undefined
      if (!session || !board || !watching.has(roomId)) return null
      if (!board.canDraw(session.state as never, self.id)) return null
      return canvasFor(roomId, `${session.id}:${board.key(session.state as never)}`)
    }
    const others = (roomId: string) =>
      [...(watchers.get(roomId)?.values() ?? [])].filter((w) => w.socket.id !== socket.id).map((w) => w.socket)

    /* The board mounts after party:open and may have missed its snapshot.
       Requesting just the canvas also avoids reopening the whole table. */
    socket.on('party:canvas:request', async (raw: unknown) => {
      const body = (raw ?? {}) as Record<string, unknown>
      const roomId = await may(body.roomId)
      const session = roomId ? sessions.get(roomId) : undefined
      const canvas = session ? CANVASES[session.game.id] : undefined
      if (!roomId || !session || !canvas || !watching.has(roomId)) return
      const key = `${session.id}:${canvas.key(session.state as never)}`
      if (body.key !== key) return
      const board = canvasFor(roomId, key)
      socket.emit('party:canvas', { roomId, key, strokes: board.strokes, canRedo: board.redo.length > 0 })
    })

    socket.on('party:stroke', (raw: unknown) => {
      const body = (raw ?? {}) as Record<string, unknown>
      const roomId = typeof body.roomId === 'string' ? body.roomId : ''
      const board = drawer(roomId)
      if (!board || body.key !== board.key) return
      const id = typeof body.id === 'string' && body.id.length <= 40 ? body.id : null
      const color = typeof body.color === 'string' && COLOR.test(body.color) ? body.color : null
      const size = typeof body.size === 'number' && body.size >= 1 && body.size <= 40 ? body.size : null
      const tool = body.tool === 'eraser' ? 'eraser' : body.tool === 'fill' ? 'fill' : 'pen'
      if (tool === 'fill' && !allowFill()) return
      const points = Array.isArray(body.points)
        ? (body.points as unknown[])
            .slice(0, tool === 'fill' ? 1 : 200)
            .filter(
              (p): p is [number, number] =>
                Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= -0.05 && n <= 1.05),
            )
        : []
      if (!id || !color || !size || points.length === 0) return
      if (board.points + points.length > MAX_POINTS) return

      let stroke = board.strokes.find((st) => st.id === id)
      if (!stroke) {
        stroke = { id, color, size, tool, points: [] }
        board.strokes.push(stroke)
        board.redo = []
      } else if (stroke.tool === 'fill' || stroke.color !== color || stroke.size !== size || stroke.tool !== tool) return
      stroke.points.push(...points)
      board.points += points.length
      for (const s of others(roomId)) s.emit('party:stroke', { roomId, key: board.key, id, color, size, tool, points })
    })

    /* Undo, redo and clear: change the drawing, and show everybody the whole of it again. */
    const editing = (event: string, change: (board: NonNullable<ReturnType<typeof drawer>>) => boolean) =>
      socket.on(event, (raw: unknown) => {
        const body = (raw ?? {}) as Record<string, unknown>
        const roomId = typeof body.roomId === 'string' ? body.roomId : ''
        const board = drawer(roomId)
        if (!board || body.key !== board.key || !allowEdit() || !change(board)) return
        for (const { socket: s } of watchers.get(roomId)?.values() ?? []) s.emit('party:canvas', { roomId, key: board.key, strokes: board.strokes, canRedo: board.redo.length > 0 })
      })

    editing('party:undo', (board) => {
      const gone = board.strokes.pop()
      if (!gone) return false
      board.points -= gone.points.length
      board.redo.push(gone)
      return true
    })
    editing('party:redo', (board) => {
      const restored = board.redo.pop()
      if (!restored) return false
      board.strokes.push(restored)
      board.points += restored.points.length
      return true
    })
    editing('party:clear', (board) => {
      if (!board.strokes.length || board.strokes.at(-1)?.tool === 'clear' || board.points >= MAX_POINTS) return false
      // A clear is an undoable operation; it never destroys the page history.
      board.strokes.push({ id: randomUUID(), color: '#fbfaf7', size: 1, tool: 'clear', points: [[0, 0]] })
      board.points += 1
      board.redo = []
      return true
    })

    socket.on('disconnect', () => {
      for (const roomId of watching) {
        stopWatching(roomId, socket.id)
        /* Remembered as on their way back, unless they are still watching from another connection. */
        if (![...(watchers.get(roomId)?.values() ?? [])].some((w) => w.userId === self.id)) {
          if (!dropped.has(roomId)) dropped.set(roomId, new Map())
          dropped.get(roomId)!.set(self.id, { name: self.name, at: Date.now() })
        }
      }
      watching.clear()
    })
  })
}
