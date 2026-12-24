import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

import { PictureCard } from '@/features/deck/Card'
import * as watchApi from '@/features/watch/api'
import { PlayMark } from '@/features/watch/PosterCard'
import { formatTime, type QueueItem } from '@/features/watch/types'
import { apiUrl } from '@/lib/config'
import type { CSSVars } from '@/lib/utils'

/** What's coming, dealt out in a row. The rank is the order. */
export function QueuePanel({
  roomId, items, nowPlayingId, disabled, onQueueChange, onPlayNow,
}: {
  roomId: string
  items: QueueItem[]
  nowPlayingId: string | null
  disabled: boolean
  onQueueChange: (items: QueueItem[]) => void
  onPlayNow: (item: QueueItem) => void
}) {
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function change(request: () => Promise<QueueItem[]>) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(null)
    try {
      onQueueChange(await request())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the queue.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function move(index: number, delta: number) {
    const next = items.map((item) => item.id)
    const target = index + delta
    if (target < 0 || target >= next.length) return
    const [id] = next.splice(index, 1)
    next.splice(target, 0, id!)
    void change(() => watchApi.reorderQueue(roomId, next))
  }

  const coming = items.filter((item) => item.id !== nowPlayingId)
  return (
    <>
      {error && <p className="pb-3 text-center font-medium text-signal-bright" role="alert">{error}</p>}
      <ol aria-label="Up next" aria-busy={busy} className="mx-auto flex w-fit max-w-full snap-x gap-5 overflow-x-auto overscroll-x-contain px-1 pb-3 pt-4 [scrollbar-width:thin]">
        {items.map((item, index) => {
          /* What's on is still first in line on the server, but it has its own place on the screen. */
          if (item.id === nowPlayingId) return null
          const place = coming.indexOf(item)
          return (
            <li key={item.id} className="arrive w-52 shrink-0 snap-start" style={{ '--i': Math.min(place, 12) } as CSSVars}>
              <button type="button" className="group block w-full rounded-[1rem] outline-offset-4 disabled:opacity-50" disabled={disabled} onClick={() => onPlayNow(item)} aria-label={`Play ${item.title} for everyone`}>
                <PictureCard src={item.thumbnail && apiUrl(item.thumbnail)} suit="hearts" rank={place === 0 ? 'A' : String(place + 1)} className="aspect-video"><PlayMark /></PictureCard>
              </button>
              <p className="mt-3 truncate font-semibold" title={item.title}>{item.title}</p>
              <div className="flex items-center">
                <span className="min-w-0 flex-1 truncate text-[0.95rem] text-mist">From {item.addedBy.name}{item.duration ? `, ${formatTime(item.duration)}` : ''}</span>
                <button type="button" className="btn btn-icon btn-quiet size-8 min-h-8" onClick={() => move(index, -1)} disabled={busy || disabled || place === 0} aria-label={`Move ${item.title} earlier`}><ChevronLeft aria-hidden className="size-5" /></button>
                <button type="button" className="btn btn-icon btn-quiet size-8 min-h-8" onClick={() => move(index, 1)} disabled={busy || disabled || index === items.length - 1} aria-label={`Move ${item.title} later`}><ChevronRight aria-hidden className="size-5" /></button>
                <button type="button" className="btn btn-icon btn-quiet size-8 min-h-8" onClick={() => void change(() => watchApi.removeFromQueue(roomId, item.id))} disabled={busy || disabled} aria-label={`Remove ${item.title}`}><X aria-hidden className="size-4.5" /></button>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
