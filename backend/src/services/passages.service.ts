import { prisma } from '../models/prisma.js'

/**
 * Every searchable passage of a subject, as numbers, kept in memory.
 *
 * A search compares the question with all of them. They are stored as text, and
 * turning a course's worth of that back into numbers for every question took
 * far longer than the comparing — with the whole server waiting on it. So it is
 * done once per subject and kept until something on the shelf changes. The
 * words themselves stay in the database; only the few best are ever needed.
 */

export type Passage = { id: string; resourceId: string; vector: Float32Array }

/** About 6 KB each, so this is some 60 MB at the very most. */
const MAX_KEPT = 10_000
/** Few enough that turning them into numbers is never a pause anybody notices. */
const BATCH = 100

const shelves = new Map<string, Promise<Passage[]>>()
const sizes = new Map<string, number>()

/** Something on this subject's shelf changed — or, with no subject, on any of them. */
export function forgetPassages(subjectId?: string) {
  if (subjectId === undefined) {
    shelves.clear()
    sizes.clear()
  } else {
    shelves.delete(subjectId)
    sizes.delete(subjectId)
  }
}

export function passagesOf(subjectId: string): Promise<Passage[]> {
  const known = shelves.get(subjectId)
  if (known) {
    /* To the back of the queue for being dropped. */
    shelves.delete(subjectId)
    shelves.set(subjectId, known)
    return known
  }

  const loading = load(subjectId)
  shelves.set(subjectId, loading)
  loading.then(
    (passages) => {
      if (shelves.get(subjectId) !== loading) return
      sizes.set(subjectId, passages.length)
      let kept = [...sizes.values()].reduce((sum, size) => sum + size, 0)
      for (const oldest of shelves.keys()) {
        if (kept <= MAX_KEPT || oldest === subjectId) break
        kept -= sizes.get(oldest) ?? 0
        forgetPassages(oldest)
      }
    },
    () => {
      if (shelves.get(subjectId) === loading) forgetPassages(subjectId)
    },
  )
  return loading
}

async function load(subjectId: string) {
  const passages: Passage[] = []
  let cursor: string | undefined
  for (;;) {
    const rows = await prisma.resourceChunk.findMany({
      where: { subjectId, resource: { status: 'ready' } },
      orderBy: { id: 'asc' },
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, resourceId: true, embedding: true },
    })
    for (const row of rows) {
      const vector = vectorFrom(row.embedding)
      if (vector) passages.push({ id: row.id, resourceId: row.resourceId, vector })
    }
    if (rows.length < BATCH) return passages
    cursor = rows.at(-1)!.id
  }
}

/** Null for one that was cut short or written some other way: it costs that passage, not the search. */
export function vectorFrom(stored: string): Float32Array | null {
  try {
    const numbers: unknown = JSON.parse(stored)
    return Array.isArray(numbers) && numbers.length > 0 ? Float32Array.from(numbers as number[]) : null
  } catch {
    return null
  }
}
