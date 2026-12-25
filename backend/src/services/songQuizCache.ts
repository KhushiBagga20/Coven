import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { gameCacheDirectory } from '../config/gameCache.js'

// Generated public metadata and video IDs only; no accounts, keys or audio.
const directory = gameCacheDirectory()
const file = path.join(directory, 'song-quiz-v4.json')
type Entry = { until: number; value: unknown }
let entries: Record<string, Entry> = {}
const loaded = readFile(file, 'utf8').then((raw) => {
  const parsed: unknown = JSON.parse(raw)
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) entries = parsed as Record<string, Entry>
}).catch(() => undefined)
/** Matching a new mix sets a couple of dozen in a row, and one write covers them all. */
const WRITE_AFTER_MS = 1_000
let writeDue = false
let writing = Promise.resolve()

export async function catalogueCacheGet<T>(key: string): Promise<T | undefined> {
  await loaded
  const entry = entries[key]
  return entry && entry.until > Date.now() ? entry.value as T : undefined
}

export async function catalogueCacheSet(key: string, value: unknown, lifetime: number) {
  await loaded
  entries[key] = { until: Date.now() + lifetime, value }
  if (writeDue) return
  writeDue = true
  setTimeout(() => {
    writeDue = false
    writing = writing.then(save).catch(() => undefined)
  }, WRITE_AFTER_MS)
}

async function save() {
  const now = Date.now()
  entries = Object.fromEntries(Object.entries(entries).filter(([, entry]) => entry.until > now))
  await mkdir(directory, { recursive: true })
  await writeFile(`${file}.tmp`, JSON.stringify(entries))
  await rename(`${file}.tmp`, file)
}
