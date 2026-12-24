import type { ReactNode } from 'react'
import { Ellipsis, ListPlus, ListStart, Play, Trash2 } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { PictureCard, rankOf } from '@/features/deck/Card'
import { menuBox, menuItem } from '@/features/dock/Dock'
import { formatTime, type WatchItem } from '@/features/watch/types'
import { apiUrl } from '@/lib/config'
import { cn, type CSSVars } from '@/lib/utils'

type Playable = Pick<WatchItem, 'title' | 'thumbnail' | 'duration'> & { subtitle?: string; playable?: boolean; reason?: string }

/**
 * A film, as a card laid on its side. Pressing it puts it on for the room,
 * the button beside its name lines it up, and the rest is in the menu.
 */
export function PosterCard({ item, at = 0, current, playing, busy, onPlay, onQueue, onPlayNext, onDelete }: {
  item: Playable
  /** Where it comes in the deal. */
  at?: number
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
  const more = (playable && onPlayNext) || onDelete
  return (
    <li className="arrive min-w-0" style={{ '--i': Math.min(at, 12) } as CSSVars}>
      <button type="button" className="group block w-full rounded-[1rem] outline-offset-4 disabled:opacity-50" disabled={!playable || (busy && !current)} onClick={onPlay} aria-label={!playable ? `${item.title}: ${item.reason}` : current ? `Back to ${item.title}` : `Play ${item.title} for everyone`}>
        <PictureCard src={item.thumbnail && apiUrl(item.thumbnail)} suit="hearts" rank={rankOf(item.title)} className="aspect-video">
          {playable && <PlayMark />}
          {!!item.duration && <span className="absolute bottom-2 left-2 rounded-[0.45rem] bg-press px-2 text-[0.9rem] font-semibold tabular-nums text-bone">{formatTime(item.duration)}</span>}
        </PictureCard>
      </button>
      <div className="mt-3.5 flex items-start gap-1">
        <div className="min-w-0 flex-1 pl-1.5">
          <h3 className="title title-s line-clamp-2 pb-0.5" title={item.title}>{item.title}</h3>
          {current ? <p className="mt-0.5 flex items-center gap-2"><span aria-hidden className="lit" />{playing ? 'On now' : 'Paused'}</p>
            : (item.reason ?? item.subtitle) && <p className={cn('mt-0.5 text-mist', !item.reason && 'truncate')}>{item.reason ?? item.subtitle}</p>}
        </div>
        <span className="-mt-2 flex shrink-0">
          {playable && <button type="button" className="btn btn-icon btn-quiet size-10 min-h-10" onClick={onQueue} disabled={busy} title="Line it up" aria-label={`Line up ${item.title}`}><ListPlus aria-hidden className="size-5" /></button>}
          {more && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger aria-label={`More for ${item.title}`} disabled={busy} className="btn btn-icon btn-quiet size-10 min-h-10"><Ellipsis aria-hidden className="size-5" /></DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className={menuBox}>
                  {playable && onPlayNext && <DropdownMenu.Item onSelect={onPlayNext} className={menuItem}><ListStart aria-hidden className="size-5" /> Play it next</DropdownMenu.Item>}
                  {onDelete && <DropdownMenu.Item onSelect={onDelete} className={menuItem}><Trash2 aria-hidden className="size-5" /> Delete it</DropdownMenu.Item>}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
        </span>
      </div>
    </li>
  )
}

/** The red spot in the middle of a card you can press, the same as the one on an empty seat. */
export function PlayMark() {
  return <span aria-hidden className="absolute grid size-13 scale-75 place-items-center rounded-full bg-hearts text-bone opacity-0 transition-[scale,opacity] duration-300 ease-(--spring) group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"><Play className="size-5.5 translate-x-px fill-current" /></span>
}

export function PosterGrid({ children }: { children: ReactNode }) {
  return <ul className="grid justify-center grid-cols-[repeat(auto-fit,minmax(min(16rem,100%),19rem))] gap-x-6 gap-y-9 max-sm:grid-cols-1">{children}</ul>
}
