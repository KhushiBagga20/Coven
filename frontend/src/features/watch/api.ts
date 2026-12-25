import { api } from '@/lib/api'
import { getSocket } from '@/lib/socket'
import { sendFile } from '@/lib/upload'
import type {
  LibraryEntry,
  QueueItem,
  ResolvedSource,
  SearchResult,
} from '@/features/watch/types'

/**
 * Tell the room the queue moved.
 *
 * Queue mutations are REST — they are durable state with an obvious HTTP shape
 * — but the *other* people in the room only ever learn about them over the
 * socket. Without this ping the person who added something is the only one who
 * can see it.
 */
function announce(roomId: string) {
  getSocket().emit('watch:queue-sync', { roomId })
}

/** Whether this deployment can search, and which sources it accepts. */
export function fetchCapabilities(roomId: string) {
  return api.get<{ search: boolean; sources: string[] }>(`/rooms/${roomId}/watch`)
}

export function searchVideos(roomId: string, query: string) {
  return api
    .get<{ results: SearchResult[] }>(
      `/rooms/${roomId}/watch/search?q=${encodeURIComponent(query)}`,
    )
    .then((response) => response.results)
}

/** Turn a pasted link, id, or plain title into something queueable. */
export function resolveInput(roomId: string, input: string) {
  return api
    .post<{ resolved: ResolvedSource }>(`/rooms/${roomId}/watch/resolve`, { input })
    .then((response) => response.resolved)
}

/** Send a local film to the server so the whole room can play it. */
export async function uploadVideo(roomId: string, file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<ResolvedSource> {
  const body = new FormData()
  body.append('video', file)
  return (await sendFile<{ resolved: ResolvedSource }>(`/api/rooms/${roomId}/watch/upload`, body, { onProgress, signal })).resolved
}

/** Videos already on the server, ready to play without uploading anything. */
export function fetchLibrary(roomId: string) {
  return api
    .get<{ items: LibraryEntry[] }>(`/rooms/${roomId}/watch/library`)
    .then((response) => response.items)
}

export function fetchQueue(roomId: string) {
  return api.get<{ items: QueueItem[] }>(`/rooms/${roomId}/watch/queue`).then((r) => r.items)
}

export type Queued = { item: QueueItem; items: QueueItem[] }

/**
 * Add one thing to the queue.
 *
 * Returns the created item alongside the new list, and callers want both: the
 * list to paint, and the item because it is the only reliable way to say
 * *which* one was just added. Position won't do it — two people adding at once
 * means the last row is not necessarily yours.
 */
/** `next` puts it directly after what is playing instead of at the end. */
export function addToQueue(roomId: string, item: Omit<ResolvedSource, 'note'>, options: { next?: boolean } = {}) {
  return api
    .post<Queued>(`/rooms/${roomId}/watch/queue`, options.next ? { ...item, next: true } : item)
    .then((response) => {
      announce(roomId)
      return response
    })
}

export function reorderQueue(roomId: string, ids: string[]) {
  return api
    .post<{ items: QueueItem[] }>(`/rooms/${roomId}/watch/queue/reorder`, { ids })
    .then((response) => {
      announce(roomId)
      return response.items
    })
}

export function removeFromQueue(roomId: string, itemId: string) {
  return api
    .del<{ items: QueueItem[] }>(`/rooms/${roomId}/watch/queue/${itemId}`)
    .then((response) => {
      announce(roomId)
      return response.items
    })
}

export function clearQueue(roomId: string) {
  return api.del<{ items: QueueItem[] }>(`/rooms/${roomId}/watch/queue`).then((response) => {
    announce(roomId)
    return response.items
  })
}

/**
 * Delete a film from the server — the file, its published segments, its entry.
 *
 * The name is encoded because a film's filename is arbitrary: spaces,
 * brackets, ampersands and dots all turn up in the ones people actually have.
 */
export function deleteFromLibrary(roomId: string, file: string) {
  return api.del<{ file: string; wasPublished: boolean; objectsRemoved: number }>(
    `/rooms/${roomId}/watch/library/${encodeURIComponent(file)}`,
  )
}
