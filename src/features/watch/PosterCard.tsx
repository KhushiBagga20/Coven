import { Film, ListPlus, ListStart, Play, Trash2 } from 'lucide-react'

import { formatTime, type WatchItem } from '@/features/watch/types'
import { apiUrl } from '@/lib/config'
import { cn } from '@/lib/utils'

type Playable = Pick<WatchItem, 'title' | 'thumbnail' | 'duration'> & { subtitle?: string; playable?: boolean; reason?: string }

export function PosterCard({ item, current, playing, busy, onPlay, onQueue, onPlayNext, onDelete }: {
  item: Playable
  current: boolean
  playing: boolean
  busy: boolean
  onPlay: () => void
  onQueue: () => void
  /** Straight after what is playing, rather than the end of Up next. */
  onPlayNext?: () => void
  onDelete?: () => void
}) {
  const playable = item.playable !== false
  return (
    <article className="min-w-0">
      <button type="button" className="group relative block aspect-video w-full overflow-hidden rounded-[0.9rem] border-[1.5px] border-chalk bg-elevated disabled:opacity-55" disabled={!playable || (busy && !current)} onClick={onPlay} aria-label={!playable ? `${item.title}: ${item.reason}` : current ? `Back to ${item.title}` : `Play ${item.title} for everyone`}>
        {item.thumbnail ? <img src={apiUrl(item.thumbnail)} alt="" loading="lazy" className="size-full object-cover" /> : <Film aria-hidden className="absolute inset-0 m-auto size-9 text-dusk" strokeWidth={1.5} />}
        {playable && <span className="absolute bottom-2.5 left-2.5 grid size-11 place-items-center rounded-full bg-press text-paper opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 max-md:opacity-100"><Play aria-hidden className="size-4.5 translate-x-px fill-current" /></span>}
        {current && <span className="absolute left-2.5 top-2.5 rounded-full bg-vermilion px-3 py-0.5 font-semibold text-press">{playing ? 'On now' : 'Paused'}</span>}
        {!!item.duration && <span className="absolute bottom-2.5 right-2.5 rounded-full bg-press px-2.5 text-[0.92rem] font-medium tabular-nums text-paper">{formatTime(item.duration)}</span>}
      </button>
      <div className="mt-2.5 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold leading-snug" title={item.title}>{item.title}</h3>
          {(item.reason ?? item.subtitle) && <p className={cn('truncate text-mist', item.reason && 'whitespace-normal')}>{item.reason ?? item.subtitle}</p>}
        </div>
        <span className="-mr-1.5 -mt-1.5 flex shrink-0">
          {playable && onPlayNext && <button type="button" className="btn btn-icon btn-quiet size-10 min-h-10" onClick={onPlayNext} disabled={busy} title="Play next" aria-label={`Play ${item.title} next`}><ListStart aria-hidden className="size-5" /></button>}
          {playable && <button type="button" className="btn btn-icon btn-quiet size-10 min-h-10" onClick={onQueue} disabled={busy} title="Add to up next" aria-label={`Add ${item.title} to up next`}><ListPlus aria-hidden className="size-5" /></button>}
          {onDelete && <button type="button" className="btn btn-icon btn-quiet size-10 min-h-10" onClick={onDelete} disabled={busy} title="Delete" aria-label={`Delete ${item.title} from the server`}><Trash2 aria-hidden className="size-5" /></button>}
        </span>
      </div>
    </article>
  )
}

export function PosterGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-x-5 gap-y-8">{children}</div>
}
