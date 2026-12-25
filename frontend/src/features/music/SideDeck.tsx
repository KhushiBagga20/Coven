import { Pause, Play, SkipForward, Volume2, VolumeX, X } from 'lucide-react'

import { LoopButton } from '@/features/music/LoopButton'
import { useMusic } from '@/features/music/MusicContext'
import { Record } from '@/features/music/Record'
import { inkStyle, useSongInk } from '@/features/music/songInk'
import { SongTime } from '@/features/music/SongTime'
import { cn } from '@/lib/utils'

/**
 * The record player, beside the table.
 *
 * Everything you reach for while you're only talking: what's on, how far in,
 * pause, skip, your own volume, and what's next. Finding a song is Listen's.
 */
export function SideDeck({ out, onOpen, onLeave, onReturn, className }: {
  /** You asked not to hear it. The space carries on. */
  out: boolean
  onOpen: () => void
  onLeave: () => void
  onReturn: () => void
  className?: string
}) {
  const { snapshot, queue, send, playPause, volume, setVolume, elsewhere, soundHeld, error } = useMusic()
  const track = snapshot?.track ?? null
  const ink = useSongInk(track)
  const playing = !!snapshot?.playing
  const next = queue.filter((one) => one.id !== track?.id).slice(0, 2)
  const says = error ?? (elsewhere ? 'Playing in your other tab.' : soundHeld && playing ? 'Tap anywhere to hear it.' : null)
  return (
    <section aria-label="Music" style={inkStyle(ink)} className={cn('arrive flex flex-col rounded-[1.3rem] bg-deep p-4 text-left shadow-[0_1.2rem_2.5rem_-0.8rem_#000,0_0_0_1px_var(--color-line)]', ink && 'song-ink song-ground', className)}>
      <div className="flex items-center gap-3.5 [@media(min-height:820px)]:block">
        <Record artwork={track?.artwork ?? null} playing={playing} className={cn('w-26 shrink-0 [@media(min-height:820px)]:w-full', !track && 'opacity-60')} />
        <div className="min-w-0 flex-1 [@media(min-height:820px)]:mt-4">
          <h2 className="title title-s line-clamp-2 pb-0.5">{track ? track.title : out ? 'You’ve stepped out' : 'Nothing playing'}</h2>
          <p className="truncate text-mist">{track ? track.artist ?? ' ' : out ? 'The others can still hear it' : 'Everyone hears what you pick'}</p>
        </div>
      </div>
      {track ? (
        <>
          <SongTime className="mt-2 gap-2.5 text-[0.95rem]" />
          <div className="flex items-center gap-1">
            <button type="button" onClick={playPause} aria-label={playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-main btn-icon size-12">{playing ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 translate-x-px fill-current" />}</button>
            <button type="button" onClick={() => snapshot && send('music:next', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The next one" className="btn btn-icon btn-quiet"><SkipForward aria-hidden className="size-5 fill-current" /></button>
            <LoopButton />
            <span className="flex-1" />
            <button type="button" onClick={onLeave} aria-label="Stop hearing it" title="Stop hearing it. Everyone else carries on." className="btn btn-icon btn-quiet"><X aria-hidden className="size-5" /></button>
          </div>
          <label className="mt-2 flex items-center gap-2.5 text-mist">
            <span className="sr-only">Your volume</span>
            <button type="button" onClick={() => setVolume(volume === 0 ? 0.8 : 0)} aria-label={volume === 0 ? 'Unmute' : 'Mute'}>{volume === 0 ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}</button>
            <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="min-w-0 flex-1 cursor-pointer accent-hearts" />
          </label>
          {says && <p role="status" className="mt-2 font-medium">{says}</p>}
          {next.length > 0 && (
            <ol aria-label="Up next" className="hair mt-3 space-y-1 pt-3 [@media(max-height:899px)]:hidden">
              {next.map((one) => <li key={one.id} className="flex items-baseline gap-2"><span className="truncate font-medium">{one.title}</span><span className="ml-auto max-w-[45%] shrink-0 truncate text-mist">{one.artist}</span></li>)}
            </ol>
          )}
          <button type="button" onClick={onOpen} className="btn btn-small mt-3 w-full">Find another song</button>
        </>
      ) : out ? <button type="button" onClick={onReturn} className="btn btn-main mt-4 w-full">Listen again</button> : <button type="button" onClick={onOpen} className="btn btn-main mt-4 w-full">Put a song on</button>}
    </section>
  )
}
