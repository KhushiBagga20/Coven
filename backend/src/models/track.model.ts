import { mergeOrder } from '../utils/order.js'
import { prisma } from './prisma.js'

/** Every track read returns this shape. */
const trackSelect = {
  id: true,
  source: true,
  ref: true,
  title: true,
  artist: true,
  album: true,
  artwork: true,
  duration: true,
  position: true,
  addedBy: { select: { id: true, name: true } },
} as const

export function listTracks(roomId: string) {
  return prisma.trackItem.findMany({
    where: { roomId },
    /* Two from before places were handed out safely can share one. */
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: trackSelect,
  })
}

export async function addTrack(input: {
  roomId: string
  addedById: string
  source: string
  ref: string
  title: string
  artist: string | null
  album: string | null
  artwork: string | null
  duration: number | null
}) {
  /* Append by max+1 rather than count — removals leave gaps, and counting
     would start reusing positions and silently reorder the queue. In one
     transaction, or two people adding at once are given the same place. */
  return prisma.$transaction(async (tx) => {
    const last = await tx.trackItem.findFirst({
      where: { roomId: input.roomId },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    return tx.trackItem.create({
      data: { ...input, position: (last?.position ?? -1) + 1 },
      select: trackSelect,
    })
  })
}

type NewTrack = Parameters<typeof addTrack>[0]

/** Put a song directly after the one playing — "play next". Front of the queue when nothing is. */
export async function addTrackNext(input: NewTrack, afterId: string | null) {
  const anchor = afterId
    ? await prisma.trackItem.findFirst({ where: { id: afterId, roomId: input.roomId }, select: { position: true } })
    : null
  if (!anchor) {
    const first = await prisma.trackItem.findFirst({
      where: { roomId: input.roomId },
      orderBy: { position: 'asc' },
      select: { position: true },
    })
    return prisma.trackItem.create({ data: { ...input, position: (first?.position ?? 1) - 1 }, select: trackSelect })
  }

  const position = anchor.position + 1
  const [, created] = await prisma.$transaction([
    prisma.trackItem.updateMany({
      where: { roomId: input.roomId, position: { gte: position } },
      data: { position: { increment: 1 } },
    }),
    prisma.trackItem.create({ data: { ...input, position }, select: trackSelect }),
  ])
  return created
}

/**
 * The queue is what is coming up, not what has been.
 *
 * Called when playback moves on: the song that was playing leaves, and so does
 * anything ahead of the new one that choosing it skipped over. `upcomingId` is
 * null when the queue has run out, and then only the finished song goes.
 */
export async function retirePlayed(roomId: string, previousId: string | null, upcomingId: string | null) {
  const upcoming = upcomingId
    ? await prisma.trackItem.findFirst({ where: { id: upcomingId, roomId }, select: { position: true } })
    : null
  if (upcoming) {
    await prisma.trackItem.deleteMany({ where: { roomId, position: { lt: upcoming.position } } })
  }
  if (previousId && previousId !== upcomingId) {
    await prisma.trackItem.deleteMany({ where: { id: previousId, roomId } })
  }
}

/** Several songs onto the end of the queue, in the order given, in one go. */
export async function addTracks(
  roomId: string,
  addedById: string,
  tracks: {
    source: string
    ref: string
    title: string
    artist: string | null
    album: string | null
    artwork: string | null
    duration: number | null
  }[],
) {
  return prisma.$transaction(async (tx) => {
    const last = await tx.trackItem.findFirst({
      where: { roomId },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    const start = (last?.position ?? -1) + 1

    const created = []
    for (const [index, track] of tracks.entries()) {
      created.push(
        await tx.trackItem.create({
          data: { ...track, roomId, addedById, position: start + index },
          select: trackSelect,
        }),
      )
    }
    return created
  })
}

export function removeTrack(roomId: string, id: string) {
  // Scoped by room so an id from elsewhere can't reach across into this one.
  return prisma.trackItem.deleteMany({ where: { id, roomId } })
}

export function clearTracks(roomId: string) {
  return prisma.trackItem.deleteMany({ where: { roomId } })
}

/** Rewrite the order from a list of ids, keeping anything the caller forgot. */
export async function reorderTracks(roomId: string, ids: string[], playingId: string | null) {
  const existing = await prisma.trackItem.findMany({
    where: { roomId },
    orderBy: { position: 'asc' },
    select: { id: true },
  })

  /* What is playing stays first. Anything put ahead of it would count as already
     been, and be cleared away unplayed when the next one starts. */
  const wanted = playingId ? [playingId, ...ids] : ids
  const ordered = mergeOrder(existing.map((track) => track.id), wanted)
  /* `updateMany`, so that one removed while this was being worked out is
     passed over instead of failing the whole reorder. */
  await prisma.$transaction(
    ordered.map((id, position) => prisma.trackItem.updateMany({ where: { id, roomId }, data: { position } })),
  )

  return listTracks(roomId)
}

export function findTrack(roomId: string, id: string) {
  return prisma.trackItem.findFirst({ where: { id, roomId }, select: trackSelect })
}

/** The track after `afterId`, or the first one when nothing is playing. */
export async function nextTrack(roomId: string, afterId: string | null) {
  const tracks = await listTracks(roomId)
  if (tracks.length === 0) return null
  if (!afterId) return tracks[0] ?? null

  const index = tracks.findIndex((track) => track.id === afterId)
  if (index === -1) return tracks[0] ?? null
  return tracks[index + 1] ?? null
}

/** Fill in a duration the client discovered once the file actually loaded. True if it was news. */
export async function setTrackDuration(roomId: string, id: string, duration: number) {
  const { count } = await prisma.trackItem.updateMany({ where: { id, roomId, duration: null }, data: { duration } })
  return count > 0
}
