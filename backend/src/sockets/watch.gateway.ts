import type { Server, Socket } from 'socket.io'

import * as queueModel from '../models/queue.model.js'
import { onPublished, onPublishFailed, publishedBehind, shouldWaitFor, uploadBehind } from '../services/publish.service.js'
import * as watch from '../services/watch.service.js'
import { socketUser } from './presence.gateway.js'
import { roomGuard } from './roomAuth.js'
import { stageDoor } from './stage.js'

/**
 * Synchronised playback.
 *
 * Rides the presence socket rather than opening its own: the connection is
 * already authenticated and already joined to the room, and `socket.rooms` is
 * therefore the membership check — you can only drive a room you are standing
 * in, with no extra database round trip per keystroke on a scrubber.
 */

/** Watchers get playback events; everyone else in the room only gets invites. */
export const watchStageRoom = (roomId: string) => `watch:${roomId}`

function toItem(row: {
  id: string
  source: string
  ref: string
  title: string
  duration: number | null
  thumbnail: string | null
}): watch.WatchItem {
  return {
    id: row.id,
    source: row.source as watch.WatchSource,
    ref: row.ref,
    title: row.title,
    duration: row.duration,
    thumbnail: row.thumbnail,
  }
}

/**
 * The same item, as the best copy of it there is.
 *
 * Only the item actually going on screen is looked up: the queue behind it is
 * not being watched yet, and may well be packaged by the time it is.
 */
async function toBestItem(row: Parameters<typeof toItem>[0]): Promise<watch.WatchItem> {
  const item = toItem(row)
  if (item.source !== 'file') return { ...item, subtitles: [] }

  const entry = await publishedBehind(item.ref)
  if (entry) {
    return { ...item, ref: entry.url, duration: item.duration ?? entry.durationSeconds, subtitles: entry.subtitles ?? [] }
  }
  /* Still packaging: hold the room on "getting it ready" rather than start the
     raw file, which buffers for anyone slower than its bitrate. */
  const file = uploadBehind(item.ref)
  const preparing = file !== null && shouldWaitFor(file)
  return { ...item, subtitles: [], ...(preparing ? { preparing: true } : {}) }
}

/** Whether a queued upload's ref points at this file in the uploads folder. */
const isLocalCopyOf = (file: string) => (item: watch.WatchItem) =>
  item.source === 'file' && uploadBehind(item.ref) === file

function roomIdFrom(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null
  const value = (raw as { roomId?: unknown }).roomId
  return typeof value === 'string' ? value : null
}

/** Set once the gateway is attached, so REST work can reach the room too. */
let watchIo: Server | null = null

/** A film is being deleted: anywhere it is still loaded, though nobody is watching, goes back to an empty screen. */
export function takeOff(matches: (item: watch.WatchItem) => boolean, by: { id: string; name: string }) {
  for (const roomId of watch.roomsShowing(matches)) {
    const state = watch.apply(roomId, by, { action: 'advance', item: null })
    watchIo?.to(watchStageRoom(roomId)).emit('watch:state', state)
  }
}

function numberFrom(raw: unknown, key: string): number | undefined {
  const value = (raw as Record<string, unknown>)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function attachWatchGateway(io: Server) {
  watchIo = io
  /*
   * A film finishes publishing while a room is already watching it from this
   * machine: switch them over where they are. One short rebuffer at the swap,
   * then the rest of the film from the CDN instead of a home upload line.
   */
  onPublished((file, entry) => {
    for (const roomId of watch.roomsShowing(isLocalCopyOf(file))) {
      io.to(watchStageRoom(roomId)).emit(
        'watch:state',
        watch.apply(
          roomId,
          { id: 'huddle', name: '' },
          { action: 'upgrade', ref: entry.url, subtitles: entry.subtitles ?? [], duration: entry.durationSeconds },
        ),
      )
    }
  })

  /* Packaging failed: the raw file is all there is, so let the room have it. */
  onPublishFailed((file) => {
    for (const roomId of watch.roomsShowing(isLocalCopyOf(file))) {
      const current = watch.snapshot(roomId)
      if (!current.item?.preparing) continue
      io.to(watchStageRoom(roomId)).emit(
        'watch:state',
        watch.apply(roomId, { id: 'huddle', name: '' }, { action: 'upgrade', ref: current.item.ref, subtitles: [] }),
      )
    }
  })

  io.on('connection', (socket: Socket) => {
    const state = socketUser(socket)
    if (!state) return

    /* The presence gateway stores `userId`; attribution wants a plain actor. */
    const self = { id: state.userId, name: state.name }

    const may = roomGuard(socket, self.id)
    const stage = stageDoor(socket, watchStageRoom, may)
    /* A player that finished while the connection was down says so the moment
       it is back, which is before the page has been opened again. */
    let lateEnd: { roomId: string; seq: number } | null = null

    const pushState = (roomId: string) => {
      io.to(watchStageRoom(roomId)).emit('watch:state', watch.snapshot(roomId))
    }

    const pushQueue = async (roomId: string) => {
      const items = await queueModel.listQueue(roomId)
      io.to(roomId).emit('watch:queue', { roomId, items })
    }

    const pushViewers = (roomId: string) => {
      const { viewers } = watch.snapshot(roomId)
      /* The whole room, not just the stage — the hub shows a live badge on the
         Watch button for people who haven't come in yet. */
      io.to(roomId).emit('watch:viewers', { roomId, viewers })
    }

    /*
     * Clock offset.
     *
     * Playback correctness rests on every client agreeing what "now" is, and
     * browser clocks are routinely seconds out. The client pings a few times,
     * halves the round trip, and works from the offset — so a skewed machine
     * corrects against real elapsed time rather than its own wrong wall clock.
     */
    socket.on('watch:ping', (raw: unknown) => {
      const sent = numberFrom(raw ?? {}, 'sent')
      socket.emit('watch:pong', { sent, serverTime: Date.now() })
    })

    const leaveStage = (roomId: string) => {
      if (!stage.close(roomId)) return
      watch.removeViewer(roomId, socket.id)
      pushViewers(roomId)
      /* Emptying the stage pauses the room, so tell whoever is left. */
      pushState(roomId)
    }

    socket.on('watch:open', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await stage.open(roomId))) return

      const first = watch.addViewer(roomId, socket.id, self.id, self.name) === 1
      /* Only the first person opening it is news. After that the stage is
         already live and the badge in the hub says so. */
      if (first) {
        socket.to(roomId).emit('watch:invite', {
          roomId,
          by: { id: self.id, name: self.name },
        })
      }

      /* Nobody was connected when it finished, so nobody has moved the room on.
         Their player reached the end already and will not say so twice. */
      const { item, ...current } = watch.snapshot(roomId)
      const late = lateEnd?.roomId === roomId ? lateEnd.seq : null
      lateEnd = null
      if (item && (first || late !== null) && watch.ranOut(current, item.duration, late)) await finished(roomId, current.seq)

      socket.emit('watch:stream-ready', { roomId })
      socket.emit('watch:state', watch.apply(roomId, self, { action: 'open' }))
      pushViewers(roomId)
      /* Theirs alone: arriving changed nothing in it for anybody else. */
      socket.emit('watch:queue', { roomId, items: await queueModel.listQueue(roomId) })
    })

    socket.on('watch:close', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (roomId) leaveStage(roomId)
    })

    /** A late joiner, or a socket that just reconnected, asking where we are. */
    socket.on('watch:sync-request', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await may(roomId))) return
      socket.emit('watch:state', watch.snapshot(roomId))
      socket.emit('watch:queue', { roomId, items: await queueModel.listQueue(roomId) })
    })

    /**
     * The queue changed over REST.
     *
     * Adding is a plain HTTP call, so without this the person who added
     * something is the only one who sees it — everyone else's panel stays
     * stale until they reopen the stage.
     */
    socket.on('watch:queue-sync', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !(await may(roomId))) return
      await pushQueue(roomId)
    })

    socket.on('watch:control', (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !stage.has(roomId)) return

      const body = (raw ?? {}) as Record<string, unknown>
      const action = body.action

      let control: watch.WatchControl | null = null
      switch (action) {
        case 'play':
          control = { action: 'play', position: numberFrom(body, 'position') }
          break
        case 'pause':
          control = { action: 'pause', position: numberFrom(body, 'position') }
          break
        case 'seek': {
          const position = numberFrom(body, 'position')
          if (position === undefined) return
          control = { action: 'seek', position }
          break
        }
        case 'rate': {
          const rate = numberFrom(body, 'rate')
          if (rate === undefined) return
          control = { action: 'rate', rate }
          break
        }
        case 'release':
          control = { action: 'release' }
          break
        default:
          return
      }

      io.to(watchStageRoom(roomId)).emit('watch:state', watch.apply(roomId, self, control))
    })

    /** Put a specific queue item on, now. */
    socket.on('watch:load', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId || !stage.has(roomId)) return

      const itemId = (raw as { itemId?: unknown }).itemId
      if (typeof itemId !== 'string') return

      const row = await queueModel.findQueueItem(roomId, itemId)
      if (!row) return

      const position = numberFrom(raw, 'position')
      const item = await toBestItem(row)
      const current = watch.snapshot(roomId)
      const sameItem = position === undefined && current.item?.id === itemId
      const state = sameItem
        ? watch.apply(roomId, self, { action: 'play' })
        : watch.apply(roomId, self, { action: 'load', item, position })
      io.to(watchStageRoom(roomId)).emit('watch:state', state)
      /* Choosing something else from the queue skips what sat ahead of it, and
         what was playing is done with. */
      if (!sameItem) {
        await queueModel.retirePlayed(roomId, current.item?.id ?? null, itemId)
        await pushQueue(roomId)
      }
    })

    // A distinct, acknowledged event keeps an older server from loading
    // a streaming title at zero after silently ignoring its start position.
    socket.on('watch:stream-start', async (raw: unknown, ack: unknown) => {
      if (typeof ack !== 'function') return
      const roomId = roomIdFrom(raw)
      if (!roomId || !stage.has(roomId)) return ack({ ok: false, error: 'Reconnect to the watch room.' })
      const position = numberFrom(raw, 'position')
      const { itemId } = raw as { itemId?: unknown }
      if (typeof itemId !== 'string' || position === undefined || position < 0) {
        return ack({ ok: false, error: 'The player is still loading. Try again when it is ready.' })
      }

      try {
        const row = await queueModel.findQueueItem(roomId, itemId)
        if (row?.source !== 'external' || !stage.has(roomId) || !socket.connected) {
          return ack({ ok: false, error: 'Could not start this streaming title in the room.' })
        }
        const previous = watch.snapshot(roomId).item?.id ?? null
        const state = watch.apply(roomId, self, { action: 'load', item: toItem(row), position })
        io.to(watchStageRoom(roomId)).emit('watch:state', state)
        if (previous !== itemId) {
          await queueModel.retirePlayed(roomId, previous, itemId)
          await pushQueue(roomId)
        }
        ack({ ok: true })
      } catch {
        ack({ ok: false, error: 'The server could not load the streaming title. Try again.' })
      }
    })

    /**
     * The current item finished.
     *
     * Every client's player fires this at roughly the same moment, so advancing
     * is a request, not a decision — the first one in wins and the rest are
     * dropped by the sequence guard, which is what stops five clients each
     * skipping the queue forward by one.
     */
    socket.on('watch:ended', async (raw: unknown) => {
      const roomId = roomIdFrom(raw)
      if (!roomId) return
      const seq = numberFrom((raw ?? {}) as Record<string, unknown>, 'seq')
      if (stage.has(roomId)) await finished(roomId, seq)
      else if (seq !== undefined) lateEnd = { roomId, seq }
    })

    const finished = async (roomId: string, seq: number | undefined) => {
      const current = watch.snapshot(roomId)
      if (seq !== undefined && seq !== current.seq) return
      if (!current.item) return

      const next = await queueModel.nextInQueue(roomId, current.item.id)
      const item = next ? await toBestItem(next) : null
      /* Two people's players can both be past the check above while the queue
         is being read. Whoever is second finds the film already changed. */
      if (watch.snapshot(roomId).item?.id !== current.item.id) return
      io.to(watchStageRoom(roomId)).emit('watch:state', watch.apply(roomId, self, { action: 'advance', item }))
      await queueModel.retirePlayed(roomId, current.item.id, next?.id ?? null)
      await pushQueue(roomId)
    }

    socket.on('disconnecting', () => {
      /* Swept by socket id across every room, not just the ones this
         connection thinks it staged — a close that never landed would
         otherwise leave a phantom viewer holding the room open forever. */
      for (const roomId of watch.dropSocket(socket.id)) {
        const state = watch.snapshot(roomId)
        io.to(roomId).emit('watch:viewers', { roomId, viewers: state.viewers })
        io.to(watchStageRoom(roomId)).emit('watch:state', state)
      }
      stage.clear()
    })
  })
}
