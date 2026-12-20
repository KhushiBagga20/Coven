import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'

import * as watchApi from '@/features/watch/api'
import { formatTime, type QueueItem } from '@/features/watch/types'
import { apiUrl } from '@/lib/config'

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

  if (items.length === 0) return <p className="py-4 text-mist">Nothing lined up. Add something with the list button under it.</p>
  return (
    <>
      {error && <p className="py-3 font-medium text-signal-bright" role="alert">{error}</p>}
      <ol aria-label="Up next" aria-busy={busy}>
        {items.map((item, index) => {
          const current = item.id === nowPlayingId
          return (
            <li key={item.id} className="group border-b border-line py-3">
              <button type="button" className="flex w-full items-center gap-3 text-left" disabled={disabled} onClick={() => onPlayNow(item)} aria-label={current ? `Back to ${item.title}` : `Play ${item.title} for everyone`}>
                <span className="relative block aspect-video w-24 shrink-0 overflow-hidden rounded-[0.5rem] border-[1.5px] border-chalk bg-elevated">{item.thumbnail && <img src={apiUrl(item.thumbnail)} alt="" loading="lazy" className="size-full object-cover" />}</span>
                <span className="min-w-0">
                  <strong className="line-clamp-2 font-semibold leading-snug">{item.title}</strong>
                  <span className="block truncate text-[0.95rem] text-mist">{current ? 'On now' : `From ${item.addedBy.name}`}{item.duration ? `, ${formatTime(item.duration)}` : ''}</span>
                </span>
              </button>
              <div className="-ml-2 mt-1 flex">
                <button type="button" className="btn btn-icon btn-quiet size-9 min-h-9" onClick={() => move(index, -1)} disabled={busy || disabled || index === 0} aria-label={`Move ${item.title} up`}><ChevronUp aria-hidden className="size-5" /></button>
                <button type="button" className="btn btn-icon btn-quiet size-9 min-h-9" onClick={() => move(index, 1)} disabled={busy || disabled || index === items.length - 1} aria-label={`Move ${item.title} down`}><ChevronDown aria-hidden className="size-5" /></button>
                <button type="button" className="btn btn-icon btn-quiet size-9 min-h-9" onClick={() => void change(() => watchApi.removeFromQueue(roomId, item.id))} disabled={busy || disabled} aria-label={`Remove ${item.title}`}><X aria-hidden className="size-5" /></button>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
