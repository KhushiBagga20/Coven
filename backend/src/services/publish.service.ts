import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'

import { deletePrefix, publicUrl, r2Enabled, uploadDirectory } from './r2.service.js'
import { extractPoster, extractSubtitles, probe, toHls } from './transcode.service.js'
import { hasSpaceFor, UPLOAD_DIR, UPLOAD_ROUTE, uploadNotes } from './upload.service.js'
import { report } from '../utils/contain.js'
import { jsonIndex } from '../utils/jsonIndex.js'

/**
 * Getting a film from the uploads folder onto the CDN.
 *
 * Two steps that are useless apart: repackage to HLS so playback can start
 * without reading a huge index, and put the result on R2 so the bytes stop
 * coming out of this machine. Doing only the first leaves every viewer sharing
 * one home upload link; doing only the second still makes them download tens
 * of megabytes before the first frame.
 *
 * What is published is tracked in a small index beside the videos rather than
 * in the database. The uploads folder is already the source of truth for what
 * exists — a file dropped in over SSH appears, one deleted vanishes — and a
 * table would immediately start disagreeing with it.
 */

const INDEX_FILE = '.published.json'

export type PublishedEntry = {
  /** Filename in the uploads folder this was made from. */
  file: string
  /** Key prefix in the bucket, so it can be replaced or removed later. */
  keyPrefix: string
  /** Master playlist URL — this is what the player is handed. */
  url: string
  durationSeconds: number
  width: number | null
  height: number | null
  audio: { language: string; label: string }[]
  /** WebVTT tracks pulled out of the source, if it carried any text ones. */
  subtitles: { language: string; label: string; url: string }[]
  /** A frame from the film itself, or null if it couldn't be grabbed. */
  thumbnail: string | null
  segmentCount: number
  publishedAt: number
}

const published = jsonIndex<PublishedEntry>(() => path.join(UPLOAD_DIR, INDEX_FILE))
export const readPublished = published.read

/** A film packaged onto this machine, not onto the CDN. */
const isLocal = (entry: Pick<PublishedEntry, 'url'>) => entry.url.startsWith(`${UPLOAD_ROUTE}/hls/`)

/** Where a local entry's segments live, or null if its prefix is not one of ours. */
function localDir(keyPrefix: string) {
  if (!/^hls\/[a-z0-9-]+$/.test(keyPrefix)) return null
  return path.join(UPLOAD_DIR, keyPrefix)
}

/**
 * Unpublish a file: its segments off the bucket, its entry out of the index.
 *
 * Bucket first, index second. If the bucket call fails the entry stays, and
 * the next attempt tries again — which is recoverable. Dropping the entry
 * first and then failing would strand a few thousand objects with nothing left
 * that knows their prefix, and storage is the one thing R2 charges for.
 *
 * A file that was never published is not an error here; there is simply
 * nothing to undo.
 */
export async function unpublish(file: string) {
  const entry = await publishedFor(file)
  if (!entry) return { removed: 0, wasPublished: false }

  let removed = 0
  if (isLocal(entry)) {
    /* Published onto this machine: the segments are a folder under uploads. */
    const dir = localDir(entry.keyPrefix)
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  } else if (r2Enabled()) {
    removed = await deletePrefix(entry.keyPrefix)
  }

  await published.change((index) => {
    delete index[file]
  })

  return { removed, wasPublished: true }
}

/** What has already been published for a given file, if anything. */
export async function publishedFor(file: string) {
  return (await readPublished())[file] ?? null
}

/** The file in the uploads folder a ref points at, or null if it points somewhere else. */
export function uploadBehind(ref: string) {
  const local = /^\/uploads\/([^/]+)$/.exec(ref)
  if (!local) return null
  try {
    return decodeURIComponent(local[1]!)
  } catch {
    return null
  }
}

/**
 * The packaged version of something in the queue, once there is one.
 *
 * Asked at the moment of playing rather than stored on the queue row. An item
 * queued straight after uploading, which is nearly always, then plays from the
 * CDN as soon as publishing has finished instead of over this machine's home
 * upload line; and there is only one record of its subtitles to be right.
 */
export async function publishedBehind(ref: string) {
  const file = uploadBehind(ref)
  if (file !== null) return publishedFor(file)
  return Object.values(await readPublished()).find((entry) => entry.url === ref) ?? null
}

/**
 * Files currently being published, so two requests can't race on one.
 *
 * Also what the library listing would consult to show progress; for now it
 * exists to make `publishInBackground` idempotent, since an upload retried by
 * an impatient client must not start a second ffmpeg over the same film.
 */
const inFlight = new Set<string>()

export const isPublishing = (file: string) => inFlight.has(file)

/** Told when a film's CDN version is ready, so anything already playing it can switch over. */
const listeners = new Set<(file: string, entry: PublishedEntry) => void>()
export function onPublished(listener: (file: string, entry: PublishedEntry) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Told when publishing a film gave up, so a room waiting on it can fall back to the raw file. */
const failureListeners = new Set<(file: string) => void>()
export function onPublishFailed(listener: (file: string) => void) {
  failureListeners.add(listener)
  return () => failureListeners.delete(listener)
}

/**
 * Whether playing this upload should wait for its packaged version.
 *
 * Only while packaging is actually running here. If it is not running — it
 * finished, it failed, or this server has nowhere to publish to — the raw file
 * is the only copy there will be, and holding people back for it would hold
 * them back forever.
 */
export const shouldWaitFor = (file: string) => inFlight.has(file)

/* One film at a time. Each takes every core it is given, and two at once would
   finish later than the same two in turn while slowing down everything else. */
let lane: Promise<void> = Promise.resolve()

/**
 * How often packaging a film may be cut short before it is left alone.
 *
 * A restart is an ordinary way for that to happen, and it is started again.
 * A film that keeps going down with the server may be what is taking it down.
 */
const MAX_STARTS = 3

/**
 * Publish without making the caller wait.
 *
 * Repackaging a feature-length film takes minutes and uploading it takes
 * longer, which is far past what an HTTP request can hold open. The upload
 * endpoint therefore answers as soon as the bytes are on disk — the file is
 * already playable directly at that point — and this quietly upgrades it to
 * the CDN version afterwards.
 *
 * Failures are logged rather than thrown. There is no one left to tell, and
 * the local file still plays; losing the faster path is a degradation, not an
 * outage.
 */
export function publishInBackground(file: string) {
  if (inFlight.has(file)) return
  inFlight.add(file)
  lane = lane.then(() => publishNext(file)).catch((cause: unknown) => report(`packaging ${file} ended badly`, cause))
}

async function publishNext(file: string) {
  let entry: PublishedEntry | null = null
  try {
    await noteStarts(file, (starts) => starts + 1)
    entry = await publish(file)
    console.log(`  published ${file} -> ${entry.url}`)
  } catch (cause) {
    console.error(`  could not publish ${file}: ${cause instanceof Error ? cause.message : String(cause)}`)
  }
  inFlight.delete(file)
  await noteStarts(file, () => undefined)
  if (entry) for (const listener of listeners) listener(file, entry)
  else for (const listener of failureListeners) listener(file)
}

const noteStarts = (file: string, next: (starts: number) => number | undefined) =>
  uploadNotes.change((notes) => {
    const note = notes[file]
    if (note) notes[file] = { ...note, packaging: next(note.packaging ?? 0) }
  })

/** Whether the process that made this working folder is another one, and still running. */
function stillWorking(folder: string) {
  const pid = Number(/\.(\d+)-[0-9a-f]+\.partial$/.exec(folder)?.[1])
  if (!pid || pid === process.pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/**
 * Carry on with what the last run did not finish.
 *
 * A restart in the middle of packaging used to leave gigabytes of unfinished
 * segments behind, and the film playing as the raw file from then on.
 */
export async function resumePackaging() {
  const folder = path.join(UPLOAD_DIR, 'hls')
  for (const name of await readdir(folder).catch(() => [])) {
    /* `npm run publish` packages films too, and may be busy with one right now. */
    if (name.endsWith('.partial') && !stillWorking(name)) await rm(path.join(folder, name), { recursive: true, force: true }).catch(() => undefined)
  }

  for (const [file, { packaging }] of Object.entries(await uploadNotes.read())) {
    if (packaging === undefined) continue
    if (packaging < MAX_STARTS) publishInBackground(file)
    else {
      console.warn(`  not packaging ${file} again: it was cut short ${packaging} times`)
      await noteStarts(file, () => undefined)
    }
  }
}

/**
 * A stable bucket location for a file.
 *
 * Derived from the name and size rather than being random, so publishing the
 * same film twice overwrites its own segments instead of quietly leaving a
 * second copy behind — storage is the one thing R2 does charge for.
 */
function keyPrefixFor(file: string, bytes: number) {
  const digest = createHash('sha1').update(`${file}:${bytes}`).digest('hex').slice(0, 12)
  const slug =
    path
      .parse(file)
      .name.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'video'

  return `hls/${slug}-${digest}`
}

export type PublishProgress = {
  stage: 'probing' | 'packaging' | 'uploading' | 'done'
  /** 0–1 within the current stage, or null when it can't be measured. */
  fraction: number | null
}

/**
 * Package one film from the uploads folder, and put it where it is watched from.
 *
 * With a bucket that is the CDN. Without one it is this machine: the original
 * file is one fixed bitrate, so on a home upload line behind a tunnel, anyone
 * whose connection cannot sustain it buffers — and buffering is what a room
 * feels as "it keeps stopping". With the ladder the player measures its own
 * line and drops to a lighter copy instead of stopping, which is the fix for
 * the cause rather than a longer buffer for the symptom.
 *
 * Packaged under the uploads folder either way, in a directory the library
 * listing skips. That is the drive with room for films on it; the system's
 * temporary folder may be on a small one, or in memory.
 */
export async function publish(
  file: string,
  onProgress?: (progress: PublishProgress) => void,
): Promise<PublishedEntry> {
  const source = path.join(UPLOAD_DIR, file)
  const info = await stat(source).catch(() => null)
  if (!info?.isFile()) throw new Error(`No such file in the uploads folder: ${file}`)

  onProgress?.({ stage: 'probing', fraction: null })
  const probed = await probe(source)
  const keyPrefix = keyPrefixFor(file, info.size)
  const dir = localDir(keyPrefix)
  if (!dir) throw new Error('Could not make a safe folder name for this film')
  /* The original again, and about as much again for the lighter copies. */
  if (!(await hasSpaceFor(info.size * 2))) throw new Error('There is not enough disk space to package it')

  /* Packaged beside its final home, then moved into place: a viewer must never
     be handed a playlist whose segments are still being written. */
  const work = `${dir}.${process.pid}-${randomUUID().slice(0, 8)}.partial`
  await mkdir(work, { recursive: true })
  try {
    onProgress?.({ stage: 'packaging', fraction: 0 })
    await toHls(source, work, (fraction) => onProgress?.({ stage: 'packaging', fraction }))

    /* After the ladder, so a subtitle failure can't waste the expensive step —
       and into the same directory, so one upload carries both. A poster is
       worth having on the same terms. */
    const subtitles = await extractSubtitles(source, work, probed.subtitles)
    const poster = 'poster.jpg'
    const hasPoster = await extractPoster(source, path.join(work, poster), probed.durationSeconds)
      .then(() => true)
      .catch(() => false)

    const segmentCount = r2Enabled() ? await toBucket(work, keyPrefix, onProgress) : null
    if (segmentCount === null) {
      await rm(dir, { recursive: true, force: true })
      await rename(work, dir)
    }

    const at = (name: string) =>
      segmentCount === null ? `${UPLOAD_ROUTE}/${keyPrefix}/${name}` : publicUrl(`${keyPrefix}/${name}`)
    const entry: PublishedEntry = {
      file,
      keyPrefix,
      url: at('master.m3u8'),
      durationSeconds: Math.round(probed.durationSeconds),
      width: probed.width,
      height: probed.height,
      audio: probed.audio.map((track) => ({ language: track.language, label: track.label })),
      subtitles: subtitles.map((track) => ({ language: track.language, label: track.label, url: at(track.file) })),
      thumbnail: hasPoster ? at(poster) : null,
      segmentCount: segmentCount ?? 0,
      publishedAt: Date.now(),
    }

    await published.change((index) => {
      index[file] = entry
    })
    onProgress?.({ stage: 'done', fraction: 1 })
    return entry
  } finally {
    /* Already moved, when it was kept. Otherwise it is a full copy of the
       film's bytes, and a handful of those fills the disk. */
    await rm(work, { recursive: true, force: true }).catch(() => undefined)
  }
}

/** How many files went up — or null if the bucket would not have them, and they should be served from here. */
async function toBucket(work: string, keyPrefix: string, onProgress?: (progress: PublishProgress) => void) {
  onProgress?.({ stage: 'uploading', fraction: 0 })
  try {
    return await uploadDirectory(work, keyPrefix, (done, total) =>
      onProgress?.({ stage: 'uploading', fraction: total > 0 ? done / total : null }),
    )
  } catch (cause) {
    report('the bucket refused a film, so it will be served from this machine', cause)
    /* What did get there has nothing pointing at it. */
    await deletePrefix(keyPrefix).catch(() => undefined)
    return null
  }
}
