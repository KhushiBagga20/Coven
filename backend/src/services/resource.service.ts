import path from 'node:path'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'

import { gameCacheDirectory } from '../config/gameCache.js'
import { prisma } from '../models/prisma.js'
import { report } from '../utils/contain.js'
import { lane } from '../utils/lane.js'
import { UPLOAD_DIR } from './upload.service.js'
import { readDocument } from './documentReader.service.js'
import * as embeddings from './embeddings.service.js'
import { chunk, pictureHeavy } from './extract.service.js'
import { forgetPassages } from './passages.service.js'
import * as vision from './vision.service.js'

/**
 * Turning an uploaded document into something the shelf can answer from.
 *
 * The work happens after the upload has already replied. Reading a textbook,
 * splitting it and embedding every piece is tens of seconds and a few dozen
 * calls to Azure — inside the request that would be a request that times out,
 * and the person watching would have no idea whether their file arrived.
 *
 * So the row is written first with `status: 'pending'`, the response goes
 * back, and this runs on afterwards, moving the row through `processing` to
 * `ready` or `failed`. The client polls the list it already has open. That is
 * the same shape `publish.service.ts` uses for transcoding a film, for the
 * same reason.
 */

export const RESOURCE_STATUS = ['pending', 'processing', 'ready', 'failed'] as const
export type ResourceStatus = (typeof RESOURCE_STATUS)[number]

export function filePath(file: string) {
  return path.join(UPLOAD_DIR, file)
}

/**
 * The longest document worth indexing — some two thousand pages of text.
 *
 * Every passage of it is paid for, and compared with every question asked.
 */
const MAX_CHUNKS = 3000
/** How many passages to write at a time, so that everyone else gets a turn at the database. */
const WRITE_BATCH = 100

async function markFailed(resourceId: string, message: string) {
  await prisma.resource
    .update({ where: { id: resourceId }, data: { status: 'failed', error: message } })
    .catch(() => undefined)
}

/**
 * Read, split, embed, store.
 *
 * Never throws to its caller — it is started with `void` and there is nobody
 * left to catch it by the time it runs. Everything that can go wrong is
 * recorded on the row instead, because the row is the only thing the person
 * who uploaded the file is still looking at.
 */
export async function ingest(resourceId: string): Promise<void> {
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } })
  if (!resource) return

  const fail = (message: string) => markFailed(resourceId, message)
  try {
    await prisma.resource.update({
      where: { id: resourceId },
      data: { status: 'processing', error: null },
    })

    /*
     * Read the pictures too, when there are enough of them to matter.
     *
     * Gated on the same ratio that used to only produce a warning, because
     * the cost is real — a request per few images against the shared quota —
     * and a document with a logo and one diagram has nothing to gain. When it
     * does fire, the transcription is folded into the text before chunking,
     * so a screenshot of a `for` loop is indexed, retrieved and quoted
     * exactly like a paragraph that happened to be typed.
     */
    const { extracted, images } = await readDocument(
      filePath(resource.file),
      resource.mimeType,
      vision.configured() ? vision.MAX_IMAGES : 0,
    )
    const transcribed = await vision.transcribe(images)

    const pieces = chunk(
      transcribed
        ? { ...extracted, text: `${extracted.text}\n\n${transcribed}`.trim() }
        : extracted,
    )

    /*
     * A file that parsed but said nothing is a scan, almost always.
     *
     * Worth its own message rather than a generic failure: "this looks like a
     * scan" tells somebody to go and find a text version, where "could not
     * process" tells them to try the same file again.
     */
    if (pieces.length === 0) {
      await fail(
        'No text could be read from this file. If it is a scan or photographs of pages, the words are pictures — a text version of the same document will work.',
      )
      return
    }
    if (pieces.length > MAX_CHUNKS) {
      await fail('This file is too long to make searchable in one piece. Split it into parts, and upload the ones you need.')
      return
    }

    /*
     * Read, but mostly pictures.
     *
     * A worksheet whose questions are one big screenshot extracts a few
     * hundred words of surrounding prose and reports success — and the shelf
     * then says "searchable" about a document whose actual content nothing
     * can read. Every lesson and every question written from that subject is
     * quietly ungrounded, and nobody is told why.
     *
     * The threshold is deliberately loose. A document with a logo and a
     * diagram is normal; one where the pictures outweigh the text by this
     * much is a document whose meaning is in the pictures.
     */
    /* Still mostly pictures *after* trying to read them — either the vision
       pass was unavailable, or what it found was decoration rather than
       content. Either way the caveat below is still the honest thing to say. */
    const mostlyPictures = pictureHeavy(extracted, 20) && !transcribed
    const textBytes = Buffer.byteLength(extracted.text, 'utf8')

    const vectors = await embeddings.embed(pieces.map((piece) => piece.text))
    if (vectors.length !== pieces.length) {
      await fail('The embedding model returned a different number of vectors.')
      return
    }

    /*
     * Replace rather than append.
     *
     * Ingest can run twice for one resource — a retry after a rate limit, or a
     * server restarted mid-run. Without clearing first, the second pass leaves
     * two copies of every passage, and retrieval then returns the same page
     * twice and spends half the model's context repeating itself.
     *
     * Nothing searches a document that is not `ready`, and one left half
     * written by a restart is read again, so this needs no transaction — which
     * for a whole book would have everyone else waiting for the database.
     */
    await prisma.resourceChunk.deleteMany({ where: { resourceId } })
    for (const data of rowsFor(resource, pieces, vectors)) await prisma.resourceChunk.createMany({ data })
    await prisma.resource.update({
      where: { id: resourceId },
      data: {
        status: 'ready',
        /* Ready, but said so with a caveat. `error` is what the library
           surfaces, and this is worth surfacing: it is the difference
           between a document that is indexed and one that only looks it. */
        error: mostlyPictures
          ? `Only ${Math.round(textBytes / 1024)} KB of text was readable — most of this file is images, and the words inside a picture cannot be searched or quoted. Anything written from this subject will not be drawing on them.`
          : null,
        chunkCount: pieces.length,
      },
    })
  } catch (cause) {
    await fail(cause instanceof Error ? cause.message : 'Could not read this file.')
  } finally {
    forgetPassages(resource.subjectId)
  }
}

/** What goes in the database for each passage, a batch at a time. */
function rowsFor(resource: { id: string; roomId: string; subjectId: string }, pieces: ReturnType<typeof chunk>, vectors: number[][]) {
  const rows = pieces.map((piece, i) => ({
    resourceId: resource.id,
    roomId: resource.roomId,
    subjectId: resource.subjectId,
    index: piece.index,
    page: piece.page,
    text: piece.text,
    embedding: JSON.stringify(vectors[i]),
  }))
  return Array.from({ length: Math.ceil(rows.length / WRITE_BATCH) }, (_, i) => rows.slice(i * WRITE_BATCH, (i + 1) * WRITE_BATCH))
}

/* A whole folder dropped on the shelf is read two at a time: more would only
   be turned away by the service that indexes them. */
const inTurn = lane({ width: 2 })

/** Start an ingest and return immediately. See the note at the top. */
export function ingestInBackground(resourceId: string) {
  void inTurn(() => ingest(resourceId)).catch((cause) => report('a document could not be read', cause))
}

/** Carry on with whatever a restart cut short, rather than leave it "processing" for good. */
export async function resumeInterrupted() {
  const rows = await prisma.resource.findMany({
    where: { status: { in: ['pending', 'processing'] } },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  })
  for (const row of rows) ingestInBackground(row.id)
}

/** How many starts of the server may try it. */
const MAX_REREADS = 5

/**
 * Read again the documents an older version of this lost parts of.
 *
 * It dropped whatever had no full stops in it, which is all of a spreadsheet
 * and most of a list, and then called the document searchable. The files are
 * still here, so nobody needs to upload anything again. Only the documents with
 * something missing: checking is free, indexing is not. One that cannot be done
 * now is tried at the next few starts, and then left as it is.
 */
export async function rereadLosses() {
  const marker = path.join(gameCacheDirectory(), 'documents-reread-v2')
  const tries = Number(await readFile(marker, 'utf8').catch(() => '0'))
  if (tries >= MAX_REREADS) return
  /* Throws if it cannot be reached at the moment, leaving this for next time. */
  if (!(await embeddings.provider())) return

  let unfinished = false
  for (const resource of await prisma.resource.findMany({ where: { status: 'ready' } })) {
    try {
      if (!(await inTurn(() => reread(resource)))) unfinished = true
    } catch (cause) {
      unfinished = true
      report(`"${resource.title}" could not be read again, so it stays as it was`, cause)
    }
  }
  await mkdir(path.dirname(marker), { recursive: true })
  await writeFile(marker, String(unfinished ? tries + 1 : MAX_REREADS))
}

/**
 * Give one document back what it is missing. False if that has to wait.
 *
 * Unlike a first reading, this one has something to lose: the document works,
 * only not all of it. So everything that can fail happens first, and the new
 * passages take the place of the old in one step or not at all.
 */
async function reread(resource: { id: string; roomId: string; subjectId: string; title: string; file: string; mimeType: string; error: string | null }) {
  const read = await readDocument(filePath(resource.file), resource.mimeType, vision.configured() ? vision.MAX_IMAGES : 0).catch(() => null)
  /* No longer readable. The passages it has are the best there will be. */
  if (!read) return true
  const stored = await prisma.resourceChunk.findMany({ where: { resourceId: resource.id }, orderBy: { index: 'asc' }, select: { text: true } })
  if (!hasLosses(read.extracted.text, stored.map((row) => row.text))) return true

  let missed = false
  const transcribed = await vision.transcribe(read.images, () => void (missed = true))
  /* Mostly pictures, and no complaint on record: their words were read last time, and could not be now. */
  if (missed || (pictureHeavy(read.extracted, 20) && !transcribed && resource.error === null)) return false

  const pieces = chunk(transcribed ? { ...read.extracted, text: `${read.extracted.text}\n\n${transcribed}`.trim() } : read.extracted)
  if (pieces.length === 0 || pieces.length > MAX_CHUNKS) return true
  console.log(`  Reading "${resource.title}" again: parts of it were missing.`)
  const vectors = await embeddings.embed(pieces.map((piece) => piece.text))
  if (vectors.length !== pieces.length) return false
  /* Deleted while that was going on. */
  if (!(await prisma.resource.findUnique({ where: { id: resource.id }, select: { id: true } }))) return true

  await prisma.$transaction([
    prisma.resourceChunk.deleteMany({ where: { resourceId: resource.id } }),
    ...rowsFor(resource, pieces, vectors).map((data) => prisma.resourceChunk.createMany({ data })),
    prisma.resource.update({ where: { id: resource.id }, data: { chunkCount: pieces.length, ...(transcribed ? { error: null } : {}) } }),
  ])
  forgetPassages(resource.subjectId)
  return true
}

/** Whether any part of a document is in none of its passages. Spacing aside. */
export function hasLosses(text: string, passages: string[]) {
  const squash = (some: string) => some.replace(/\s+/g, '')
  const whole = squash(text)
  const kept = passages.map(squash).join('\n')
  /* Both are in the same order, so each piece is looked for from where the last
     one was found. From the top every time, a book held the server up for seconds. */
  let from = 0
  for (let at = 0; at < whole.length; at += 300) {
    const piece = whole.slice(at, at + 40)
    from = kept.indexOf(piece, from)
    if (from < 0) from = kept.indexOf(piece)
    if (from < 0) return true
  }
  return false
}

/**
 * Delete a resource, its chunks, and the file behind it.
 *
 * The row goes through Prisma's cascade; the file on disk has nothing to
 * cascade from, so it is removed here. A missing file is not an error worth
 * surfacing — the row is going either way, and a resource that half-exists is
 * worse than one that is fully gone.
 */
export async function remove(resourceId: string) {
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } })
  if (!resource) return

  await prisma.resource.deleteMany({ where: { id: resourceId } })
  forgetPassages(resource.subjectId)
  await rm(filePath(resource.file), { force: true }).catch(() => undefined)
}
