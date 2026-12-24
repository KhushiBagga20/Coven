import { ChevronDown, ChevronUp, Music4, X } from 'lucide-react'

import * as musicApi from '@/features/music/api'
import { formatTime, type QueuedTrack } from '@/features/music/types'
import { cn } from '@/lib/utils'

/** The running order, and nothing else. Adding to it happens where the songs are. */
export function UpNext({ roomId, items, nowPlayingId, onQueueChange, onPlayNow }: { roomId: string; items: QueuedTrack[]; nowPlayingId: string | null; onQueueChange: (items: QueuedTrack[]) => void; onPlayNow: (track: QueuedTrack) => void }) {
  async function move(index: number, delta: number) {
    const next = [...items]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    /* Optimistic, then reconciled with what the server actually stored — a
       reorder that visibly lags a click feels broken. */
    onQueueChange(next)
    onQueueChange(
      await musicApi.reorderQueue(
        roomId,
        next.map((track) => track.id),
      ),
    )
  }

  if (items.length === 0) return <p className="mx-auto max-w-[48ch] py-6 text-center text-mist">Nothing lined up. Find a song above, then press the list button beside it and it waits its turn.</p>
  return (
    <ol>
      {items.map((track, index) => {
        const current = track.id === nowPlayingId
        return (
          <li key={track.id} className={cn('flex items-center rounded-[0.9rem] pr-1.5 transition-colors hover:bg-deep', current && 'bg-deep')}>
            <button type="button" onClick={() => onPlayNow(track)} aria-label={`Play ${track.title} now`} className="flex min-w-0 flex-1 items-center gap-4 rounded-[0.9rem] py-2.5 pl-2.5 text-left -outline-offset-2">
              <span className="title w-7 shrink-0 text-center text-[1.3rem] tabular-nums">{index + 1}</span>
              <span className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-[0.6rem] bg-elevated">{track.artwork ? <img src={track.artwork} alt="" className="size-full object-cover" loading="lazy" /> : <Music4 aria-hidden className="size-5" />}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{track.title}</span><span className="block truncate text-mist">{current ? 'On now' : [track.artist, `from ${track.addedBy.name}`].filter(Boolean).join(', ')}</span></span>
              {track.duration != null && <span className="hidden shrink-0 tabular-nums text-mist sm:block">{formatTime(track.duration)}</span>}
            </button>
            <button type="button" onClick={() => void move(index, -1)} disabled={index === 0} aria-label={`Move ${track.title} up`} className="btn btn-icon btn-quiet size-10 min-h-10 max-sm:size-9"><ChevronUp aria-hidden className="size-5" /></button>
            <button type="button" onClick={() => void move(index, 1)} disabled={index === items.length - 1} aria-label={`Move ${track.title} down`} className="btn btn-icon btn-quiet size-10 min-h-10 max-sm:size-9"><ChevronDown aria-hidden className="size-5" /></button>
            <button type="button" onClick={async () => onQueueChange(await musicApi.removeFromQueue(roomId, track.id))} aria-label={`Remove ${track.title}`} className="btn btn-icon btn-quiet size-10 min-h-10 max-sm:size-9"><X aria-hidden className="size-5" /></button>
          </li>
        )
      })}
    </ol>
  )
}
