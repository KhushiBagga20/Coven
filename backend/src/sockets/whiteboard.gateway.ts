import { randomUUID } from 'node:crypto'
import type { Server, Socket } from 'socket.io'
import { z } from 'zod'

import { prisma } from '../models/prisma.js'
import * as whiteboards from '../services/whiteboard.service.js'
import { tokenBucket } from '../utils/limiter.js'
import { tidy } from '../utils/text.js'
import { ackFrom, type Ack } from './ack.js'
import { socketUser } from './presence.gateway.js'
import { MAX_ID, roomGuard } from './roomAuth.js'

/**
 * Writing on the same page at the same time.
 *
 * Two kinds of message. Anything finished (a stroke, a moved picture, a new
 * page) is written down first, answered, and only then passed on, so what
 * everyone sees is what will be there tomorrow. Anything on its way (a stroke
 * still being drawn, where somebody is pointing) is passed straight along and
 * forgotten.
 */
const channel = (boardId: string) => `whiteboard:${boardId}`

/** One open page of a whiteboard. Somebody with two tabs is here twice. */
type Seat = { key: string; userId: string; name: string; pageId: string | null }
type Table = { roomId: string; seats: Map<string, Seat>; leader: string | null }
const tables = new Map<string, Table>()

const seatsOf = (table: Table | undefined) => [...(table?.seats.values() ?? [])]

/** Who has this board open, once each. */
export function peopleOn(boardId: string) {
  return [...new Map(seatsOf(tables.get(boardId)).map((seat) => [seat.userId, { id: seat.userId, name: seat.name }])).values()]
}

/** One at a time on each board: what's passed on has to arrive in the order it was written down. */
const lines = new Map<string, Promise<unknown>>()
function inTurn<T>(boardId: string, work: () => Promise<T>): Promise<T> {
  const mine = (lines.get(boardId) ?? Promise.resolve()).then(work, work)
  const settled = mine.catch(() => undefined).finally(() => {
    if (lines.get(boardId) === settled) lines.delete(boardId)
  })
  lines.set(boardId, settled)
  return mine
}

const near = z.number().finite().min(-20_000).max(20_000)
const colour = z.string().max(9)
const livePiece = z.object({
  id: z.string().max(64),
  kind: z.enum(['ink', 'shape']),
  c: colour,
  w: z.number().finite().min(0).max(400),
  hl: z.literal(1).optional(),
  s: z.enum(['line', 'arrow', 'box', 'oval']).optional(),
  /** Ink: the points since the last message. A shape: its two corners, whole each time. */
  p: z.array(near).max(1500),
})
const viewInput = z.object({ x: near, y: near, w: z.number().finite().min(1).max(40_000), h: z.number().finite().min(1).max(40_000) })
const change = z.discriminatedUnion('do', [
  z.object({ do: z.literal('add'), after: z.string().max(MAX_ID).nullable() }),
  z.object({ do: z.literal('remove'), pageId: z.string().max(MAX_ID) }),
  z.object({ do: z.literal('paper'), pageId: z.string().max(MAX_ID), paper: z.enum(whiteboards.PAPERS) }),
])

export function attachWhiteboardGateway(io: Server) {
  io.on('connection', (socket: Socket) => {
    const state = socketUser(socket)
    if (!state) return
    const self = { userId: state.userId, name: state.name }
    const key = randomUUID().slice(0, 8)

    const may = roomGuard(socket, self.userId)
    /** Boards this connection has open. */
    const mine = new Set<string>()
    /** The latest time each was asked for. Closing one while it's still being opened wins. */
    const wanted = new Map<string, number>()
    let asks = 0
    /** Which room a board is in never changes, so it's only looked up once. */
    const roomOf = new Map<string, string>()

    const writes = tokenBucket(60, 6000)
    const passing = tokenBucket(150, 4000)

    /** The board, if this person belongs in its room. */
    async function board(raw: unknown): Promise<string | null> {
      const boardId = (raw as { boardId?: unknown } | null)?.boardId
      if (typeof boardId !== 'string' || !boardId || boardId.length > MAX_ID) return null
      let roomId = roomOf.get(boardId)
      if (!roomId) {
        if (!(await whiteboards.ready())) return null
        roomId = (await prisma.whiteboard.findUnique({ where: { id: boardId }, select: { roomId: true } }))?.roomId
        if (!roomId) return null
        roomOf.set(boardId, roomId)
      }
      return (await may(roomId)) ? boardId : null
    }

    function tellPeople(boardId: string) {
      const table = tables.get(boardId)
      if (!table) return
      io.to(channel(boardId)).emit('whiteboard:people', { boardId, people: seatsOf(table), leader: table.leader })
    }
    /** For everyone looking at the shelf: who's in which. */
    function tellRoom(boardId: string, roomId: string) {
      io.to(roomId).emit('whiteboard:here', { roomId, boardId, here: peopleOn(boardId) })
    }

    function leave(boardId: string) {
      if (!mine.delete(boardId)) return
      void socket.leave(channel(boardId))
      const table = tables.get(boardId)
      if (!table) return
      table.seats.delete(socket.id)
      if (table.leader === key) table.leader = null
      if (table.seats.size) tellPeople(boardId)
      else tables.delete(boardId)
      tellRoom(boardId, table.roomId)
    }

    /**
     * Do something that has to be kept, and answer it.
     *
     * `later` means nothing is wrong with it, only with the timing: the page
     * holds on to it and asks again. Any other refusal is final.
     */
    async function keep(raw: unknown, ack: Ack, work: (boardId: string) => Promise<object | void>) {
      if (!writes()) return ack({ ok: false, later: true })
      const boardId = await board(raw)
      if (!boardId) return ack({ ok: false, error: 'That whiteboard is gone.' })
      try {
        ack({ ok: true, ...(await inTurn(boardId, () => work(boardId))) })
      } catch (cause) {
        if (cause instanceof whiteboards.Refused) return ack({ ok: false, error: cause.message })
        if (cause instanceof z.ZodError) return ack({ ok: false, error: 'That couldn’t be put on the page.' })
        /* Deleted between asking and writing. */
        if (!(await prisma.whiteboard.count({ where: { id: boardId } }))) return ack({ ok: false, error: 'That whiteboard is gone.' })
        throw cause
      }
    }
    const field = (raw: unknown, name: string) => (raw as Record<string, unknown>)[name]
    const pageIn = (raw: unknown) => z.string().min(1).max(MAX_ID).parse(field(raw, 'pageId'))

    socket.on('whiteboard:open', async (raw: unknown, maybeAck: unknown) => {
      const ack = ackFrom(maybeAck)
      const asked = (raw as { boardId?: unknown } | null)?.boardId
      const turn = ++asks
      if (typeof asked === 'string' && asked.length <= MAX_ID && wanted.size < 100) wanted.set(asked, turn)
      const boardId = await board(raw)
      const found = boardId && (await whiteboards.open(boardId))
      if (!found) return ack({ ok: false, error: 'That whiteboard is gone.' })
      if (!socket.connected || wanted.get(boardId) !== turn) return ack({ ok: false, later: true })
      const roomId = roomOf.get(boardId)!
      mine.add(boardId)
      await socket.join(channel(boardId))
      const table = tables.get(boardId) ?? { roomId, seats: new Map<string, Seat>(), leader: null }
      if (!mine.has(boardId)) return
      tables.set(boardId, table)
      table.seats.set(socket.id, { key, ...self, pageId: found.pages[0]?.id ?? null })
      /* Read again now that we're listening, so nothing falls between the two. */
      ack({ ok: true, board: (await whiteboards.open(boardId)) ?? found, key })
      tellPeople(boardId)
      tellRoom(boardId, roomId)
    })

    socket.on('whiteboard:close', (raw: unknown) => {
      const boardId = (raw as { boardId?: unknown } | null)?.boardId
      if (typeof boardId !== 'string') return
      wanted.delete(boardId)
      leave(boardId)
    })

    /** What's on a page. */
    socket.on('whiteboard:page', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        const pageId = pageIn(raw)
        const items = await whiteboards.itemsOn(boardId, pageId)
        return { items }
      })
    })
    socket.on('whiteboard:turn', (raw: unknown) => {
      const { boardId, pageId } = (raw ?? {}) as Record<string, unknown>
      const seat = typeof boardId === 'string' ? tables.get(boardId)?.seats.get(socket.id) : undefined
      if (!seat || typeof pageId !== 'string' || pageId.length > MAX_ID || seat.pageId === pageId || !passing()) return
      seat.pageId = pageId
      tellPeople(boardId as string)
    })

    socket.on('whiteboard:put', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        const pageId = pageIn(raw)
        const items = whiteboards.itemsInput.parse(field(raw, 'items'))
        await whiteboards.put(boardId, pageId, items)
        socket.to(channel(boardId)).emit('whiteboard:put', { boardId, pageId, items })
      })
    })

    socket.on('whiteboard:drop', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        const pageId = pageIn(raw)
        const ids = whiteboards.idsInput.parse(field(raw, 'ids'))
        await whiteboards.drop(boardId, pageId, ids)
        socket.to(channel(boardId)).emit('whiteboard:drop', { boardId, pageId, ids })
      })
    })

    socket.on('whiteboard:pages', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        const what = change.parse(field(raw, 'change'))
        let added: string | undefined
        if (what.do === 'add') added = await whiteboards.addPage(boardId, what.after)
        else if (what.do === 'remove') await whiteboards.removePage(boardId, what.pageId)
        else await whiteboards.setPaper(boardId, what.pageId, what.paper)
        const pages = await whiteboards.pagesOf(boardId)
        socket.to(channel(boardId)).emit('whiteboard:pages', { boardId, pages })
        return { pages, added }
      })
    })

    socket.on('whiteboard:edit', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        const edit = z.object({ title: z.string().trim().min(1).max(120).transform((title) => tidy(title)).optional(), dark: z.boolean().optional() }).parse(raw)
        const board = await whiteboards.edit(boardId, edit)
        socket.to(channel(boardId)).emit('whiteboard:edit', { boardId, ...board })
      })
    })

    socket.on('whiteboard:delete', async (raw: unknown, maybeAck: unknown) => {
      await keep(raw, ackFrom(maybeAck), async (boardId) => {
        await whiteboards.remove(boardId)
        io.to(channel(boardId)).emit('whiteboard:gone', { boardId })
        tables.delete(boardId)
        io.in(channel(boardId)).socketsLeave(channel(boardId))
      })
    })

    /** A stroke or a shape that hasn't been finished yet. */
    socket.on('whiteboard:live', (raw: unknown) => {
      const { boardId, pageId, piece } = (raw ?? {}) as Record<string, unknown>
      if (typeof boardId !== 'string' || !mine.has(boardId) || typeof pageId !== 'string' || pageId.length > MAX_ID || !passing()) return
      const parsed = livePiece.safeParse(piece)
      if (parsed.success) socket.to(channel(boardId)).emit('whiteboard:live', { boardId, pageId, from: key, piece: parsed.data })
    })

    /** Where somebody is, and whether they're pointing at it. */
    socket.on('whiteboard:cursor', (raw: unknown) => {
      const { boardId, pageId, x, y, point } = (raw ?? {}) as Record<string, unknown>
      if (typeof boardId !== 'string' || !mine.has(boardId) || typeof pageId !== 'string' || pageId.length > MAX_ID || !passing()) return
      const away = x === null
      if (!away && !(near.safeParse(x).success && near.safeParse(y).success)) return
      socket.to(channel(boardId)).volatile.emit('whiteboard:cursor', { boardId, pageId, from: key, x: away ? null : x, y: away ? null : y, point: point === true })
    })

    /** Take everyone along: they see the page you're on, and the part of it you're looking at. */
    socket.on('whiteboard:lead', (raw: unknown) => {
      const { boardId, on } = (raw ?? {}) as Record<string, unknown>
      const table = typeof boardId === 'string' && mine.has(boardId) ? tables.get(boardId) : undefined
      if (!table || !passing()) return
      if (on === true) table.leader = key
      else if (table.leader === key) table.leader = null
      else return
      tellPeople(boardId as string)
    })
    socket.on('whiteboard:view', (raw: unknown) => {
      const { boardId, pageId, view } = (raw ?? {}) as Record<string, unknown>
      if (typeof boardId !== 'string' || !mine.has(boardId) || tables.get(boardId)?.leader !== key || typeof pageId !== 'string' || pageId.length > MAX_ID || !passing()) return
      const parsed = viewInput.safeParse(view)
      if (parsed.success) socket.to(channel(boardId)).emit('whiteboard:view', { boardId, pageId, from: key, view: parsed.data })
    })

    socket.on('disconnecting', () => {
      for (const boardId of [...mine]) leave(boardId)
    })
  })
}
