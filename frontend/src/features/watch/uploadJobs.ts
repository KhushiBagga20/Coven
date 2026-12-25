import { useSyncExternalStore } from 'react'

import * as watchApi from '@/features/watch/api'
import { UploadStopped } from '@/lib/upload'

/**
 * An upload that outlives the screen it was started on.
 *
 * The request used to belong to the Watch panel: its progress lived in that
 * panel's state, so walking back to the hub made the upload look like it had
 * vanished — nothing on screen said it was still going, nobody knew whether to
 * wait, and reloading the page killed it without a word. The request itself
 * was never cancelled; it was just invisible.
 *
 * Held here, outside React, so the whole app can show it, and so the finished
 * film is added to the room's queue by this module and not by a component that
 * may no longer exist.
 */

export type UploadJob = {
  id: number
  roomId: string
  name: string
  fraction: number
  status: 'sending' | 'done' | 'failed'
  error?: string
}

let job: UploadJob | null = null
let counter = 0
let stopper: AbortController | null = null
let clearTimer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(next: UploadJob | null) {
  job = next
  for (const listener of listeners) listener()
}

/** Closing the tab mid-upload throws the bytes away, so ask first. */
function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault()
}

export const currentUpload = () => job

/** Stop the one that's going. What was sent is thrown away, and nothing joins the queue. */
export const cancelUpload = () => stopper?.abort()

export function dismissUpload() {
  clearTimeout(clearTimer)
  if (job && job.status !== 'sending') set(null)
}

export function useUpload() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => job,
  )
}

/** Whether the Watch page is showing the upload itself, so the floating one can step aside. */
let seen = false
export function setSeenInPlace(next: boolean) {
  seen = next
  for (const listener of listeners) listener()
}
export const useSeenInPlace = () => useSyncExternalStore(
  (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  () => seen,
)

/**
 * Send a film and add it to the room's queue when it lands.
 *
 * Resolves with the new queue so a panel that is still open can put it on
 * straight away; a panel that has been closed simply ignores the answer, and
 * the film is in "Up next" either way.
 */
export async function startUpload(roomId: string, file: File): Promise<watchApi.Queued> {
  if (job?.status === 'sending') {
    throw new Error('An upload is still going. Wait for it to finish first.')
  }
  clearTimeout(clearTimer)

  const mine: UploadJob = { id: ++counter, roomId, name: file.name, fraction: 0, status: 'sending' }
  set(mine)
  const mineToStop = new AbortController()
  stopper = mineToStop
  window.addEventListener('beforeunload', warnBeforeLeaving)

  try {
    const resolved = await watchApi.uploadVideo(roomId, file, (fraction) => {
      if (job?.id === mine.id) set({ ...mine, fraction })
    }, mineToStop.signal)
    /* Past here it's on the server and joining the queue, so there's nothing left to stop. */
    stopper = null
    const queued = await watchApi.addToQueue(roomId, resolved)
    set({ ...mine, fraction: 1, status: 'done' })
    clearTimer = setTimeout(dismissUpload, 8000)
    return queued
  } catch (error) {
    if (error instanceof UploadStopped) {
      set(null)
      throw error
    }
    set({
      ...mine,
      status: 'failed',
      error: error instanceof Error ? error.message : 'Could not upload this video.',
    })
    throw error
  } finally {
    stopper = null
    window.removeEventListener('beforeunload', warnBeforeLeaving)
  }
}
