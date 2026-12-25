import type { Server, Socket } from 'socket.io'
import { assertMembership, getRoom } from '../services/room.service.js'
import { socketUser } from './presence.gateway.js'
import { report } from '../utils/contain.js'
import { advance, createMatch, parseFlick, penStyle, shoot, type PenMatch } from '../games/penfight.js'
import type { Position } from '../games/penfight.physics.js'
import { ackFrom } from './ack.js'

const channel = (id: string) => `game:${id}`
const object = (raw: unknown): Record<string, unknown> => raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}

/* A tenth of a millimetre on a desk: far finer than any screen, and a third less to send for every shot. */
const fine = (n: number) => Math.round(n * 1e4) / 1e4
const placed = ({ x, z, angle, onDesk }: Position): Position => ({ x: fine(x), z: fine(z), angle: fine(angle), onDesk })

/** Server-owned shots keep a phone sleeping mid-flick from freezing the room. */
export function attachGameGateway(io: Server) {
  const matches = new Map<string, PenMatch>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let epoch = Date.now()
  const wire = (roomId: string, match: PenMatch) => ({
    ...match,
    shot: match.shot && { ...match.shot, frames: match.shot.frames.map((pair) => pair.map(placed)) },
    roomId,
    serverNow: Date.now(),
  })
  const publish = (roomId: string, match: PenMatch) => {
    matches.set(roomId, match)
    io.to(channel(roomId)).emit('game:state', wire(roomId, match))
    clearTimeout(timers.get(roomId))
    // Finished desks are ephemeral too; do not accumulate rooms indefinitely.
    const delay = match.phase === 'over' ? 30 * 60_000 : Math.max(0, match.deadline - Date.now())
    const clear = () => {
      matches.delete(roomId)
      timers.delete(roomId)
      io.to(channel(roomId)).emit('game:state', { roomId, cleared: true })
    }
    const timer = setTimeout(() => {
      if (matches.get(roomId) !== match) return
      if (match.phase === 'over') return clear()
      try {
        publish(roomId, advance(match, Math.max(Date.now(), match.deadline)))
      } catch (cause) {
        /* A desk nothing can move on any more is worse than an empty one. */
        report('pen fight could not move on', cause)
        clear()
      }
    }, delay)
    timer.unref()
    timers.set(roomId, timer)
  }
  io.on('connection', (socket: Socket) => {
    const user = socketUser(socket)
    if (!user) return
    const seated = new Set<string>()
    /* Desks this screen has open, whether or not the server has got as far as letting it sit down. */
    const wanted = new Set<string>()
    socket.on('game:open', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const { roomId } = object(raw)
      if (typeof roomId !== 'string') return ack({ error: 'Choose a room first.' })
      try {
        wanted.add(roomId)
        await assertMembership(user.userId, roomId)
        /* Closed again, or gone, while that was checked: nothing would ever take them out. */
        if (!socket.connected || !wanted.has(roomId)) return ack({ error: 'You have left the desk.' })
        seated.add(roomId)
        await socket.join(channel(roomId))
        const match = matches.get(roomId)
        socket.emit('game:state', match ? wire(roomId, match) : { roomId, cleared: true })
        ack({ ok: true })
      } catch {
        wanted.delete(roomId)
        ack({ error: 'You are no longer in this room.' })
      }
    })
    socket.on('game:close', (raw: unknown) => {
      const { roomId } = object(raw)
      if (typeof roomId !== 'string') return
      wanted.delete(roomId)
      seated.delete(roomId)
      void socket.leave(channel(roomId))
    })
    socket.on('game:start', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const { roomId, opponent, styles } = object(raw)
      if (typeof roomId !== 'string' || !seated.has(roomId)) return ack({ error: 'Reconnecting to the desk. Try again in a moment.' })
      try {
        const room = await getRoom(user.userId, roomId)
        const opponentId = object(opponent).id
        const other = room.members.find(m => m.id === opponentId && m.id !== user.userId)
        if (!other || !room.online.includes(other.id)) return ack({ error: 'That friend is not in the room right now.' })
        const current = matches.get(roomId)
        if (current && current.winner === null) return ack({ error: 'A match is already on this desk.' })
        const chosen = Array.isArray(styles) ? styles : []
        const match = createMatch([{ id: user.userId, name: user.name }, { id: other.id, name: other.name }], ++epoch, Date.now(), [penStyle(chosen[0]), penStyle(chosen[1] ?? 'gel')])
        publish(roomId, match)
        ack({ ok: true })
      } catch { ack({ error: 'Could not open this desk. Check your room connection.' }) }
    })
    socket.on('game:flick', (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const data = object(raw), roomId = data.roomId
      if (typeof roomId !== 'string' || !seated.has(roomId)) return ack({ error: 'Reconnect before flicking.' })
      const match = matches.get(roomId)
      if (!match || data.epoch !== match.epoch || data.seq !== match.seq) return ack({ error: 'The turn changed. Aim again.' })
      if (match.phase !== 'aim' || match.players[match.turn].id !== user.userId) return ack({ error: 'Wait for your turn.' })
      if (Date.now() >= match.deadline) return ack({ error: 'Time is up for that turn.' })
      const shot = parseFlick(data.shot)
      if (!shot) return ack({ error: 'Pull back from your pen to take a shot.' })
      publish(roomId, shoot(match, shot, Date.now()))
      ack({ ok: true })
    })
    // Legacy game:motion / game:settled deliberately have no handlers.
    socket.on('game:end', (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const data = object(raw), roomId = data.roomId
      if (typeof roomId !== 'string' || !seated.has(roomId)) return ack({ error: 'Reconnect to leave the match.' })
      const match = matches.get(roomId)
      if (!match || data.epoch !== match.epoch) return ack({ error: 'This match has already ended.' })
      if (!match.players.some(p => p.id === user.userId) && match.phase !== 'over') return ack({ error: 'Only a player can end the match.' })
      clearTimeout(timers.get(roomId))
      timers.delete(roomId)
      matches.delete(roomId)
      io.to(channel(roomId)).emit('game:state', { roomId, cleared: true })
      ack({ ok: true })
    })
  })
}
