import { Ellipsis, Heart, ListPlus, ListStart, Music4, Pause, Play, Plus, X } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { menuBox, menuItem } from '@/features/dock/Dock'
import { formatTime, type LibraryTrack, type Playlist } from '@/features/music/types'
import { cn } from '@/lib/utils'

/**
 * One song. The same row everywhere a song appears, so the heart, the menu and
 * what's playing always look and work the same.
 *
 * Pressing it plays it for the room. Lining it up is the button beside it, and
 * everything rarer is in the menu.
 */
export function TrackRow({ track, index, note, playing, current, liked, playlists, onPlay, onLike, onQueue, onPlayNext, onAddToPlaylist, onNewPlaylist, onRemove, removeLabel }: {
  track: LibraryTrack
  /** Where it comes in a list whose order matters. */
  index?: number
  note?: string
  playing?: boolean
  current?: boolean
  liked?: boolean
  playlists?: Playlist[]
  onPlay: () => void
  onLike?: () => void
  /** Join the end of the queue. */
  onQueue?: () => void
  /** Straight after what is playing. */
  onPlayNext?: () => void
  onAddToPlaylist?: (playlistId: string) => void
  onNewPlaylist?: () => void
  onRemove?: () => void
  removeLabel?: string
}) {
  return (
    <div className={cn('group flex items-center gap-1 rounded-[0.9rem] pr-1.5 transition-colors hover:bg-deep', current && 'bg-deep')}>
      <button type="button" onClick={onPlay} aria-label={`${current && playing ? 'Pause' : 'Play'} ${track.title}`} className="flex min-w-0 flex-1 items-center gap-4 rounded-[0.9rem] py-2.5 pl-2.5 text-left -outline-offset-2">
        {index !== undefined && <span className="title w-7 shrink-0 text-center text-[1.3rem] tabular-nums">{index + 1}</span>}
        <span className="relative grid size-13 shrink-0 place-items-center overflow-hidden rounded-[0.6rem] bg-elevated">
          {track.artwork ? <img src={track.artwork} alt="" className="size-full object-cover" loading="lazy" /> : <Music4 aria-hidden className="size-5" />}
          <span className={cn('absolute inset-0 grid place-items-center bg-press text-bone opacity-0 transition-opacity', current ? 'opacity-85' : 'group-hover:opacity-85')}>{current && playing ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 translate-x-px fill-current" />}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate', current ? 'font-bold' : 'font-semibold')}>{track.title}</span>
          <span className="block truncate text-mist">{[track.artist, note].filter(Boolean).join(', ') || track.album}</span>
        </span>
        {track.duration != null && <span className="hidden shrink-0 tabular-nums text-mist sm:block">{formatTime(track.duration)}</span>}
      </button>
      {onLike && <button type="button" onClick={onLike} aria-label={liked ? `Take ${track.title} off your liked songs` : `Like ${track.title}`} aria-pressed={liked} className="btn btn-icon btn-quiet size-10 min-h-10 max-sm:hidden"><Heart aria-hidden className={cn('size-5', liked && 'fill-diamonds text-diamonds')} /></button>}
      {onQueue && <button type="button" onClick={onQueue} aria-label={`Line up ${track.title}`} title="Line it up" className="btn btn-icon btn-quiet size-10 min-h-10"><ListPlus aria-hidden className="size-5" /></button>}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger aria-label={`More for ${track.title}`} className="btn btn-icon btn-quiet size-10 min-h-10"><Ellipsis aria-hidden className="size-5" /></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className={cn(menuBox, 'max-h-96 overflow-y-auto')}>
            {onPlayNext && <DropdownMenu.Item onSelect={onPlayNext} className={menuItem}><ListStart aria-hidden className="size-5" /> Play it next</DropdownMenu.Item>}
            {onLike && <DropdownMenu.Item onSelect={onLike} className={cn(menuItem, 'sm:hidden')}><Heart aria-hidden className={cn('size-5', liked && 'fill-current')} /> {liked ? 'Stop liking it' : 'Like it'}</DropdownMenu.Item>}
            {onAddToPlaylist && (
              <>
                <DropdownMenu.Separator className="hair my-1.5" />
                <DropdownMenu.Label className="px-3.5 py-1.5 text-mist">Put it in a playlist</DropdownMenu.Label>
                {(playlists ?? []).map((playlist) => <DropdownMenu.Item key={playlist.id} onSelect={() => onAddToPlaylist(playlist.id)} className={menuItem}><span className="max-w-60 truncate">{playlist.name}</span></DropdownMenu.Item>)}
                {onNewPlaylist && <DropdownMenu.Item onSelect={onNewPlaylist} className={menuItem}><Plus aria-hidden className="size-5" /> A new one</DropdownMenu.Item>}
              </>
            )}
            {onRemove && <><DropdownMenu.Separator className="hair my-1.5" /><DropdownMenu.Item onSelect={onRemove} className={menuItem}><X aria-hidden className="size-5" /> {removeLabel ?? 'Remove'}</DropdownMenu.Item></>}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}
