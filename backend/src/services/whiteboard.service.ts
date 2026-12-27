import { randomUUID } from 'node:crypto'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { Prisma } from '@prisma/client'
import { z } from 'zod'

import { prisma } from '../models/prisma.js'
import { HttpError } from '../utils/HttpError.js'
import { tidy } from '../utils/text.js'
import { UPLOAD_DIR, hasSpaceFor } from './upload.service.js'

/**
 * Whiteboards: what is on them, and the rules for putting something there.
 *
 * Every page is the same size for everybody, in units of its own, so a circle
 * drawn round a word on a phone is round the same word on a laptop.
 */
export const PAGE = { width: 1600, height: 1200 }
export const PAPERS = ['plain', 'lines', 'grid', 'dots'] as const
export type Paper = (typeof PAPERS)[number]

const MAX_BOARDS = 200
const MAX_PAGES = 100
const MAX_ITEMS = 5000
const MAX_PICTURES = 300
/** How much of a first page goes out with the shelf, for its cover. */
const COVER_ITEMS = 120
const COVER_CHARS = 60_000

const id = z.string().regex(/^[\w-]{8,64}$/)
/* A page is 1600 by 1200, but things can hang off its edges while they're moved about. */
const at = z.number().finite().min(-8000).max(8000)
const size = z.number().finite().min(0).max(8000)
/** `ink` is black on paper and white on a blackboard. Anything else is itself. */
const colour = z.union([z.literal('ink'), z.string().regex(/^#[0-9a-f]{6}$/i)])

const ink = z.object({
  c: colour,
  w: z.number().finite().min(0.2).max(400),
  /** A highlighter: see-through, and the same width all along. */
  hl: z.literal(1).optional(),
  /** x, y and how hard it was pressed, over and over. */
  p: z.array(at).min(3).max(12_000).refine((list) => list.length % 3 === 0),
})
const shape = z.object({
  s: z.enum(['line', 'arrow', 'box', 'oval']),
  c: colour,
  w: z.number().finite().min(0.2).max(400),
  x1: at, y1: at, x2: at, y2: at,
})
const text = z.object({
  c: colour,
  t: z.string().min(1).transform((value) => tidy(value, 4000)),
  x: at, y: at,
  w: size,
  size: z.number().finite().min(4).max(600),
})
const picture = z.object({
  x: at, y: at, w: size, h: size,
  file: z.string().regex(/^[\w-]{36}\.(webp|jpg|png)$/),
})

const order = z.number().finite()
export const itemInput = z.discriminatedUnion('kind', [
  z.object({ id, z: order, kind: z.literal('ink'), data: ink }),
  z.object({ id, z: order, kind: z.literal('shape'), data: shape }),
  z.object({ id, z: order, kind: z.literal('text'), data: text }),
  z.object({ id, z: order, kind: z.literal('picture'), data: picture }),
])
export type Item = z.infer<typeof itemInput>
export const itemsInput = z.array(itemInput).min(1).max(200)
export const idsInput = z.array(id).min(1).max(MAX_ITEMS)

/** Something to tell the person drawing, rather than a fault. */
export class Refused extends Error {}

type ItemRow = { id: string; kind: string; data: string; z: number }
const itemOf = (row: ItemRow) => ({ id: row.id, kind: row.kind, z: row.z, data: JSON.parse(row.data) as unknown })

/**
 * Whether this server's database has been brought up to date for them.
 *
 * The tables are new. A server running new code on last week's database would
 * otherwise offer a page where nothing can be saved.
 */
let isReady = false
export async function ready() {
  if (isReady) return true
  try {
    await prisma.whiteboardItem.count({ where: { id: '' } })
    isReady = true
  } catch {
    /* No table, or a database client made before there was one. */
  }
  return isReady
}

export async function list(subjectId: string) {
  const rows = await prisma.whiteboard.findMany({
    where: { subjectId },
    orderBy: { updatedAt: 'desc' },
    include: {
      createdBy: { select: { id: true, name: true } },
      _count: { select: { pages: true } },
      pages: {
        orderBy: { position: 'asc' },
        take: 1,
        include: { items: { orderBy: [{ z: 'asc' }, { id: 'asc' }], take: COVER_ITEMS } },
      },
    },
  })
  return rows.map(({ pages: [first], _count, ...row }) => {
    let room = COVER_CHARS
    return {
      id: row.id,
      title: row.title,
      dark: row.dark,
      updatedAt: row.updatedAt,
      createdBy: row.createdBy,
      pageCount: _count.pages,
      cover: {
        paper: first?.paper ?? 'plain',
        items: (first?.items ?? []).filter((item) => item.kind !== 'picture' && (room -= item.data.length) > 0).map(itemOf),
      },
    }
  })
}

export async function create(input: { roomId: string; subjectId: string; userId: string; title: string }) {
  if ((await prisma.whiteboard.count({ where: { subjectId: input.subjectId } })) >= MAX_BOARDS) {
    throw HttpError.badRequest('This subject is full of whiteboards. Delete one you’ve finished with first.')
  }
  return prisma.whiteboard.create({
    data: {
      roomId: input.roomId,
      subjectId: input.subjectId,
      createdById: input.userId,
      title: input.title,
      pages: { create: { position: 0 } },
    },
    select: { id: true, title: true },
  })
}

export const pagesOf = (boardId: string) =>
  prisma.whiteboardPage.findMany({
    where: { boardId },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: { id: true, paper: true },
  })

export async function open(boardId: string) {
  const board = await prisma.whiteboard.findUnique({
    where: { id: boardId },
    select: { id: true, title: true, dark: true },
  })
  return board && { ...board, pages: await pagesOf(boardId) }
}

const onBoard = async (boardId: string, pageId: string) => {
  const page = await prisma.whiteboardPage.findFirst({ where: { id: pageId, boardId }, select: { id: true } })
  if (!page) throw new Refused('That page has been taken out.')
}

export async function itemsOn(boardId: string, pageId: string) {
  await onBoard(boardId, pageId)
  const rows = await prisma.whiteboardItem.findMany({ where: { pageId }, orderBy: [{ z: 'asc' }, { id: 'asc' }] })
  return rows.map(itemOf)
}

const touch = (boardId: string) => prisma.whiteboard.update({ where: { id: boardId }, data: { updatedAt: new Date() } })

/** Add these, or change them if they're there already. */
export async function put(boardId: string, pageId: string, items: Item[]) {
  await onBoard(boardId, pageId)
  const ids = items.map((item) => item.id)
  const there = await prisma.whiteboardItem.findMany({ where: { id: { in: ids } }, select: { id: true, pageId: true } })
  /* An id is only good on the page it was made on: it's what stops one board reaching into another. */
  if (there.some((row) => row.pageId !== pageId)) throw new Refused('That belongs to another page.')
  const fresh = new Set(ids).size - there.length
  if (fresh > 0 && (await prisma.whiteboardItem.count({ where: { pageId } })) + fresh > MAX_ITEMS) {
    throw new Refused('This page is full. Add another one to carry on.')
  }
  const writes: Prisma.PrismaPromise<unknown>[] = items.map(({ id: itemId, kind, data, z: level }) => {
    const row = { kind, data: JSON.stringify(data), z: level }
    return prisma.whiteboardItem.upsert({ where: { id: itemId }, create: { id: itemId, pageId, ...row }, update: row })
  })
  await prisma.$transaction([...writes, touch(boardId)])
}

export async function drop(boardId: string, pageId: string, ids: string[]) {
  await onBoard(boardId, pageId)
  await prisma.$transaction([
    prisma.whiteboardItem.deleteMany({ where: { pageId, id: { in: ids } } }),
    touch(boardId),
  ])
}

export async function edit(boardId: string, change: { title?: string; dark?: boolean }) {
  return prisma.whiteboard.update({ where: { id: boardId }, data: change, select: { title: true, dark: true } })
}

/** A new page after `after`, on the same paper. */
export async function addPage(boardId: string, after: string | null) {
  const pages = await pagesOf(boardId)
  if (pages.length >= MAX_PAGES) throw new Refused(`A whiteboard holds ${MAX_PAGES} pages. Start another for the rest.`)
  const found = pages.findIndex((page) => page.id === after)
  const spot = found < 0 ? pages.length : found + 1
  const page = await prisma.whiteboardPage.create({
    data: { boardId, position: spot, paper: pages[spot - 1]?.paper ?? 'dots' },
    select: { id: true, paper: true },
  })
  await renumber([...pages.slice(0, spot), page, ...pages.slice(spot)])
  await touch(boardId)
  return page.id
}

const renumber = (pages: { id: string }[]) =>
  prisma.$transaction(pages.map((page, position) => prisma.whiteboardPage.update({ where: { id: page.id }, data: { position } })))

export async function removePage(boardId: string, pageId: string) {
  await onBoard(boardId, pageId)
  if ((await prisma.whiteboardPage.count({ where: { boardId } })) < 2) throw new Refused('A whiteboard needs at least one page.')
  await prisma.whiteboardPage.delete({ where: { id: pageId } })
  await touch(boardId)
}

export async function setPaper(boardId: string, pageId: string, paper: Paper) {
  await onBoard(boardId, pageId)
  await prisma.whiteboardPage.update({ where: { id: pageId }, data: { paper } })
}

// ─── Pictures ────────────────────────────────────────────────────────────────

const PICTURES = path.join(UPLOAD_DIR, 'whiteboards')
const folderFor = (boardId: string) => path.join(PICTURES, path.basename(boardId))

/** What a picture really is, from its first few bytes rather than from what it says it is. */
function kindOf(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}

export async function savePicture(boardId: string, bytes: Buffer) {
  const kind = kindOf(bytes)
  if (!kind) throw HttpError.badRequest('That isn’t a picture we can put on a page. Try a PNG or a JPEG.')
  if (!(await hasSpaceFor(bytes.length))) throw HttpError.unavailable('The server is out of room for pictures.')
  const folder = folderFor(boardId)
  await mkdir(folder, { recursive: true })
  if ((await readdir(folder)).length >= MAX_PICTURES) throw HttpError.badRequest('This whiteboard has all the pictures it can hold.')
  const file = `${randomUUID()}.${kind}`
  await writeFile(path.join(folder, file), bytes)
  return file
}

export const pictureFile = (boardId: string, file: string) => path.join(folderFor(boardId), path.basename(file))

const discardPictures = (boardId: string) => rm(folderFor(boardId), { recursive: true, force: true }).catch(() => undefined)

/** The rows go with their subject; the files have to be told. */
export async function discardPicturesOf(subjectId: string) {
  if (!(await ready())) return
  const boards = await prisma.whiteboard.findMany({ where: { subjectId }, select: { id: true } })
  for (const board of boards) await discardPictures(board.id)
}

export async function remove(boardId: string) {
  await prisma.whiteboard.deleteMany({ where: { id: boardId } })
  await discardPictures(boardId)
}
