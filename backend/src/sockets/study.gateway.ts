import type { Server, Socket } from 'socket.io'

import * as timer from '../services/timer.service.js'
import { socketUser } from './presence.gateway.js'
import { roomGuard } from './roomAuth.js'
import { stageDoor } from './stage.js'
import { atMostEvery } from '../utils/limiter.js'

/**
 * The live half of the study page.
 *
 * One gateway for the whole activity rather than one per piece. Most of Study
 * is generated content that is written once and then read — a set of
 * questions, a page of notes, a shelf of documents — and none of that wants a
 * socket; it is REST and a table. Only two things here are genuinely live: the
 * timer everyone is sitting to, and telling the room that something new was
 * generated so a second screen does not have to be refreshed to see it.
 *
 * So this file owns the page's presence lifecycle (`study:open`/`close`), the
 * timer, and a nudge for the rest.
 */

const stageRoom = (roomId: string) => `study:${roomId}`

function roomIdFrom(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null
  const value = (raw as { roomId?: unknown }).roomId
  return typeof value === 'string' ? value : null
}

function numberFrom(raw: unknown, key: string): number | undefined {
  const value = (raw as Record<string, unknown>)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** What changed, so a client knows which list to refetch rather than all of them. */
const SYNC_KINDS = ['subjects', 'resources', 'mcq', 'notes', 'coding', 'explainers', 'whiteboards'] as const
type SyncKind = (typeof SYNC_KINDS)[number]

export function attachStudyGateway(io: Server) {
  io.on('connection', (socket: Socket) => {
    const state = socketUser(socket)
    if (!state) return

    const self = { id: state.userId, name: state.name }

    const may = roomGuard(socket, self.id)
    const stage = stageDoor(socket, stageRoom, may)

    socket.on('study:open', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await stage.open(roomId))) return
      socket.emit('study:timer', timer.apply(roomId, self, { action: 'open' }))
    })

    socket.on('study:close', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (roomId) stage.close(roomId)
    })

    socket.on('study:sync-request', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await may(roomId))) return
      socket.emit('study:timer', timer.snapshot(roomId))
    })

    socket.on('study:timer-control', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !stage.has(roomId)) return

      const body = (raw ?? {}) as Record<string, unknown>
      let control: timer.TimerControl | null = null

      switch (body.action) {
        case 'start':
        case 'pause':
        case 'reset':
        case 'skip':
          control = { action: body.action }
          break

        case 'configure': {
          const raw_ = body.durations
          if (typeof raw_ !== 'object' || raw_ === null) return
          const durations: Partial<Record<timer.TimerPhase, number>> = {}
          for (const phase of timer.TIMER_PHASES) {
            const seconds = numberFrom(raw_, phase)
            if (seconds !== undefined) durations[phase] = seconds
          }
          if (Object.keys(durations).length === 0) return
          control = { action: 'configure', durations }
          break
        }

        default:
          return
      }

      if (!control) return
      io.to(stageRoom(roomId)).emit('study:timer', timer.apply(roomId, self, control))
    })

    /**
     * Something was created over REST; everyone else only learns of it here.
     *
     * The generators are HTTP calls — they take seconds and return a whole
     * object, which is a request, not a stream. But a second person with the
     * page open should not have to refresh to see the set that just appeared,
     * so the client that made it says so and everyone refetches that one list.
     *
     * The whole room, not just the stage: the hub can show that a subject grew
     * something new without anybody having walked into Study yet.
     */
    const soon = atMostEvery(1000)
    socket.on('study:changed', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await may(roomId))) return

      const { kind, subjectId: subject } = raw as { kind?: unknown; subjectId?: unknown }
      if (typeof kind !== 'string' || !SYNC_KINDS.includes(kind as SyncKind)) return
      const subjectId = typeof subject === 'string' ? subject.slice(0, 60) : null

      /* Every one of these makes everybody else fetch a list again. */
      soon(`${roomId}|${kind}|${subjectId ?? ''}`, () => {
        socket.to(roomId).emit('study:changed', { roomId, kind, subjectId })
      })
    })

    socket.on('disconnecting', () => {
      stage.clear()
    })
  })
}
