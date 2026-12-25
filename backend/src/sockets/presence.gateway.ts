import * as cookie from 'cookie'
import { Server, type Socket } from 'socket.io'
import type { Server as HttpServer } from 'node:http'

import { SESSION_COOKIE, env } from '../config/env.js'
import * as userModel from '../models/user.model.js'
import {
  addPresence,
  dropSocket,
  presenceFor,
  removePresence,
  setCharacter,
} from '../services/presence.service.js'
import { assertMembership, roomsBelongedTo } from '../services/room.service.js'
import { readSession, tokenFrom } from '../services/token.service.js'
import { contain, report } from '../utils/contain.js'
import { tokenBucket } from '../utils/limiter.js'
import { MAX_ID } from './roomAuth.js'

type SocketState = { userId: string; name: string; joined: Set<string> }
const state = new WeakMap<Socket, SocketState>()

/**
 * The authenticated user behind a socket.
 *
 * Exported so other gateways can register their own handlers on the same
 * connection without repeating the handshake — the auth middleware here runs
 * before any `connection` listener, so this is populated by the time they see
 * the socket.
 */
export function socketUser(socket: Socket) {
  return state.get(socket)
}

function roomIdFrom(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null
  const value = (raw as { roomId?: unknown }).roomId
  return typeof value === 'string' && value.length <= MAX_ID ? value : null
}

/**
 * Questions whose answer is a whole list, or a whole list sent to everyone.
 *
 * A page asks a handful as it opens. Asked without end they would fill this
 * machine's memory with answers faster than anybody could read them.
 */
const COSTLY = new Set([
  'chat:history',
  'moment:list',
  'music:playlists-sync',
  'music:queue-sync',
  'music:sync-request',
  'pet:get',
  'presence:watch',
  'watch:queue-sync',
  'watch:sync-request',
])

/*
 * Namespaced so this can never collide with a real room id, nor with another
 * gateway's channel. It once shared `watch:` with the film player's own, and
 * clearing the one threw people out of the other: opening the room list while
 * a film was on quietly stopped it following the room.
 */
const WATCH_PREFIX = 'presence-watch:'
const watchChannel = (roomId: string) => `${WATCH_PREFIX}${roomId}`

function characterIdFrom(raw: unknown): string | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const value = (raw as { characterId?: unknown }).characterId
  return typeof value === 'string' && value.length <= 80 ? value : undefined
}

/** Real-time presence. Who is in a room, updated the moment it changes. */
export function attachPresenceGateway(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    serveClient: false,
    /* Same-origin in dev through the Vite proxy; a split deployment needs the
       frontend's origin named explicitly, same as the REST API. */
    cors: { origin: env.clientOrigins, credentials: true },
    /*
     * How long a connection may go quiet before it is dropped. The default is
     * twenty seconds — and a phone that locks for a moment, switches apps, or
     * sits on a weak signal goes quiet that long all the time. Every drop is a
     * reconnect, and a reconnect at the wrong moment (a Mafia deal, say) used
     * to leave somebody out of the game they were sitting at.
     */
    pingTimeout: 45_000,
  })

  /*
   * The handshake carries the same httpOnly session cookie as the REST API,
   * so there is no second auth mechanism to keep in step.
   */
  io.use(async (socket, next) => {
    /*
     * Cookie first, then the handshake token.
     *
     * Cross-origin the cookie may never arrive — Safari drops third-party
     * cookies — so the client also hands the token to `io({ auth })`, and that
     * is what keeps the socket authenticating when the REST calls are using a
     * bearer header.
     */
    /* A browser sends the cookie along with a socket opened by *any* page, and
       unlike a request, nothing stops that page reading the answers. So it only
       counts from the app's own pages; the token is something only they have. */
    const { cookie: header, origin } = socket.handshake.headers
    const ours = !origin || env.clientOrigins.includes(origin.replace(/\/$/, ''))
    const fromCookie = header && ours ? cookie.parse(header)[SESSION_COOKIE] : undefined
    const fromAuth = (socket.handshake.auth as { token?: unknown } | undefined)?.token
    const token =
      fromCookie ??
      (typeof fromAuth === 'string' ? fromAuth : undefined) ??
      tokenFrom({ headers: socket.handshake.headers as Record<string, unknown> })

    const userId = readSession(token)
    if (!userId) return next(new Error('Not signed in'))

    /* Hung up on rather than refused: a client takes a refusal as final, but
       comes straight back after a dropped line, so a passing database problem
       heals itself. */
    let user: Awaited<ReturnType<typeof userModel.findById>>
    try {
      user = await userModel.findById(userId)
    } catch (cause) {
      report('could not look up who is connecting', cause)
      socket.conn.close()
      return
    }
    if (!user) return next(new Error('Not signed in'))

    state.set(socket, { userId: user.id, name: user.name, joined: new Set() })
    next()
  })

  /* Each gateway adds its own connection listener — a dozen of them, and Node
     takes more than ten for a leak unless told otherwise. */
  io.sockets.setMaxListeners(30)

  io.on('connection', (socket) => {
    /* First, so that it covers the handlers every other gateway adds after. */
    contain(socket)

    /* Drawing, racing and talking together come to well under a hundred events
       a second. Anything far past that is a script or a client stuck in a
       loop, and what it sends beyond this is dropped before it is looked at. */
    const allow = tokenBucket(1500, 5_000)
    const allowCostly = tokenBucket(60, 10_000)
    socket.use(([event], next) => {
      if (allow() && (!COSTLY.has(event) || allowCostly())) next()
    })

    const self = state.get(socket)!

    /*
     * To the people standing in the room, and to anyone merely watching it.
     *
     * `to().to()` unions the two and socket.io de-duplicates, so a socket in
     * both — which is every member who has the room open — still receives one
     * copy.
     */
    const broadcast = (roomId: string) => {
      const present = presenceFor(roomId)
      io.to(roomId).to(watchChannel(roomId)).emit('presence:update', { roomId, present })
    }

    /*
     * Join and leave are *intents*, reconciled toward a desired state.
     *
     * They cannot be handled as immediate commands, because the membership
     * check is async and React fires join → leave → join on mount. Handling
     * each in isolation loses whichever one lands mid-flight: guarding drops
     * the final join, not guarding double-registers. Recording what the client
     * last asked for and converging on it is the only version that ends in the
     * right place regardless of ordering or how many arrive at once.
     */
    const desired = new Map<string, boolean>()
    const settling = new Set<string>()
    /** Last character this socket reported, replayed on (re)join. */
    let character: string | undefined

    const reconcile = async (roomId: string) => {
      if (settling.has(roomId)) return
      settling.add(roomId)

      try {
        /* Loops because the desired state can change while we await below;
           each pass re-reads it, so the last intent is the one that sticks. */
        for (;;) {
          const want = desired.get(roomId) ?? false
          const have = self.joined.has(roomId)
          if (want === have) {
            /* Settled, and out of it: nothing left to remember. */
            if (!want) desired.delete(roomId)
            return
          }

          if (!want) {
            self.joined.delete(roomId)
            socket.leave(roomId)
            removePresence(roomId, socket.id)
            broadcast(roomId)
            continue
          }

          try {
            // Presence is membership-gated, exactly like the REST route.
            await assertMembership(self.userId, roomId)
          } catch {
            socket.emit('room:error', { roomId, error: 'You are not in this room' })
            desired.delete(roomId)
            return
          }

          /* They may have left while that was in flight — or gone altogether,
             and the sweep that follows a disconnect has already been and gone.
             Added now, they would stand in the room until a restart. */
          if (!socket.connected) return
          if (!(desired.get(roomId) ?? false)) continue

          self.joined.add(roomId)
          socket.join(roomId)
          addPresence(roomId, socket.id, self.userId, self.name, character)
          broadcast(roomId)
        }
      } finally {
        settling.delete(roomId)
      }
    }

    socket.on('room:join', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId) return
      /* Carried on the join so a late arrival is drawn correctly the first
         time, rather than popping from a fallback to their real character. */
      character = characterIdFrom(raw) ?? character
      desired.set(roomId, true)
      void reconcile(roomId)
    })

    /*
     * Watching a room without being in it.
     *
     * The room list needs live counts for every room you belong to, and the
     * obvious way to get them — joining them all — is exactly wrong: the join
     * is what puts you in the presence map, so anyone with the dashboard open
     * would appear to be standing in every room at once.
     *
     * So this subscribes to the updates and nothing else. No `addPresence`,
     * which means a watcher is counted by nobody, including themselves.
     * Membership is still required: the counts are a fact about a room you
     * belong to, not a public one.
     */
    let watchRequest = 0
    socket.on('presence:watch', async (raw: unknown) => {
      const ids = (raw as { roomIds?: unknown })?.roomIds
      if (!Array.isArray(ids)) return
      const asked = ids.slice(0, 60).filter((id): id is string => typeof id === 'string')

      /* Leave whatever was being watched before, so a stale list does not
         keep delivering updates for rooms this socket has moved on from. */
      for (const room of socket.rooms) {
        if (room.startsWith(WATCH_PREFIX)) socket.leave(room)
      }

      watchRequest += 1
      const request = watchRequest
      const mine = asked.length > 0 ? await roomsBelongedTo(self.userId, asked) : []
      /* A newer list arrived while this one was being checked, or they left. */
      if (request !== watchRequest || !socket.connected) return

      for (const roomId of mine) {
        socket.join(watchChannel(roomId))
        /* Answer immediately rather than waiting for the next change —
           otherwise a room that nobody touches reads as empty until
           somebody happens to move. */
        socket.emit('presence:update', { roomId, present: presenceFor(roomId) })
      }
    })

    socket.on('presence:character', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId) return

      /*
       * An absent id means "I don't know yet", never "take my character away".
       *
       * The client computes this from the signed-in user, so it is briefly
       * undefined on a remount or while the session is re-fetched. Writing
       * that through replaced a character somebody had chosen with nothing at
       * all, and because every other client falls back to an id-derived
       * character when presence carries none, the room would suddenly draw
       * them as someone else entirely — the wrong avatar, on everyone else's
       * screen but their own, until they changed it again.
       *
       * There is no way to be wearing no character, so there is nothing this
       * could legitimately be clearing.
       */
      const announced = characterIdFrom(raw)
      if (!announced) return

      character = announced
      if (setCharacter(roomId, socket.id, character)) broadcast(roomId)
    })

    socket.on('room:leave', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId) return
      desired.set(roomId, false)
      void reconcile(roomId)
    })

    socket.on('disconnect', () => {
      desired.clear()
      /* Swept by socket id rather than by what this connection *believed* it
         had joined, so a room it never finished leaving still gets cleaned. */
      for (const roomId of dropSocket(socket.id)) broadcast(roomId)
      self.joined.clear()
    })
  })

  return io
}
