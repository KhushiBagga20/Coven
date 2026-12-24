import { useState } from 'react'
import { Circle, Heart, Mic, Pause, Play, Quote, SkipBack, SkipForward, Square, Volume2, VolumeX } from 'lucide-react'

import { FaceOf } from '@/features/deck/Face'
import { LoopButton } from '@/features/music/LoopButton'
import { useMusic } from '@/features/music/MusicContext'
import { Record } from '@/features/music/Record'
import { formatTime } from '@/features/music/types'
import { cn } from '@/lib/utils'

/**
 * The deck: what the room is hearing, always on the table.
 *
 * Split by who a control belongs to. Play, seek and skip are the room's, and
 * move the song for everybody. The row underneath (volume, singing, the words)
 * is yours alone and never leaves this browser.
 */
export function Deck({ liked, onToggleLike, words, hasWords, onWords, selfId }: {
  liked: boolean
  onToggleLike: () => void
  words: boolean
  hasWords: boolean
  onWords: () => void
  selfId: string | undefined
}) {
  const { snapshot, queue, send, position, duration, soundHeld, playPause, error, volume, setVolume, singalong } = useMusic()
  const [scrubbing, setScrubbing] = useState<number | null>(null)
  const track = snapshot?.track ?? null
  /* While a finger is down the bar follows the finger, not the room. */
  const shown = scrubbing ?? position
  const percent = duration > 0 ? Math.min(100, (shown / duration) * 100) : 0
  const listeners = snapshot?.listeners ?? []
  const recorders = listeners.filter((one) => one.recording)
  const commit = () => {
    if (scrubbing !== null) send('music:control', { action: 'seek', position: scrubbing })
    setScrubbing(null)
  }
  const trouble = error ?? singalong.error
  return (
    <section aria-label="On the deck" className="flex shrink-0 flex-col bg-diamonds text-press [--color-chalk:var(--color-press)] [--color-elevated:#e14e28] [--color-dusk:#7a2a12] [--color-signal:var(--color-press)] [--color-void:var(--color-bone)] min-[900px]:w-[min(29rem,42%)] min-[900px]:overflow-y-auto" data-lenis-prevent>
      <div className="m-auto w-full px-5 py-5 min-[900px]:max-w-[27rem] min-[900px]:px-8 min-[900px]:py-8">
        <div className="flex items-center gap-5 min-[900px]:block">
          <Record artwork={track?.artwork ?? null} playing={!!snapshot?.playing} className="w-32 shrink-0 min-[900px]:w-full min-[900px]:max-w-[calc((100dvh-var(--bar)-21rem)*1.42)]" />
          <div className="min-w-0 flex-1 min-[900px]:mt-9">
            <h2 className="title line-clamp-3 pb-1 text-[clamp(1.4rem,2.5vw,2.3rem)] leading-[1.04]">{track?.title ?? 'Nothing on the deck'}</h2>
            <p className="mt-1 truncate text-[1.05rem] font-medium">{track ? ([track.artist, track.album].filter(Boolean).join(', ') || ' ') : 'Find a song and it plays for everyone.'}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 font-medium tabular-nums min-[900px]:mt-6">
          <span>{formatTime(shown)}</span>
          <label className="relative flex h-9 min-w-0 flex-1 items-center">
            <span className="sr-only">Where in the song</span>
            <span aria-hidden className="absolute inset-x-0 h-1.5 rounded-full bg-press/25" />
            <span aria-hidden className="absolute h-1.5 rounded-full bg-press" style={{ width: `${percent}%` }} />
            <input type="range" min={0} max={Math.max(1, duration)} step={0.5} value={shown} aria-valuetext={formatTime(shown)} disabled={!track || duration === 0} onChange={(event) => setScrubbing(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={() => setScrubbing(null)} className="absolute inset-x-0 h-9 w-full cursor-pointer appearance-none rounded-full bg-transparent disabled:cursor-default [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-press [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-press" />
          </label>
          <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
        </div>

        <div className="mt-1 flex items-center gap-2">
          <button type="button" onClick={() => snapshot && send('music:previous', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The one before" className="btn btn-icon btn-quiet"><SkipBack aria-hidden className="size-5 fill-current" /></button>
          <button type="button" onClick={playPause} disabled={!track} aria-label={snapshot?.playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-ink btn-icon size-15 hover:border-press hover:bg-bone hover:text-press">{snapshot?.playing ? <Pause aria-hidden className="size-6 fill-current" /> : <Play aria-hidden className="size-6 translate-x-px fill-current" />}</button>
          <button type="button" onClick={() => snapshot && send('music:next', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The next one" className="btn btn-icon btn-quiet"><SkipForward aria-hidden className="size-5 fill-current" /></button>
          <LoopButton />
          <span className="flex-1" />
          <button type="button" onClick={onToggleLike} disabled={!track} aria-label={liked ? 'Take it off your liked songs' : 'Like this song'} aria-pressed={liked} className="btn btn-icon btn-quiet"><Heart aria-hidden className={cn('size-6', liked && 'fill-current')} /></button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {hasWords && <button type="button" onClick={onWords} aria-pressed={words} className={cn('btn btn-small', words && 'btn-ink')}><Quote aria-hidden className="size-4.5" /> Words</button>}
          <button type="button" onClick={singalong.toggleSinging} aria-pressed={singalong.singing} className={cn('btn btn-small', singalong.singing && 'btn-ink')}><Mic aria-hidden className="size-4.5" /> {singalong.singing ? 'Stop singing' : 'Sing along'}</button>
          {/* Only while a microphone is open: recording the music on its own is just copying the file. */}
          {singalong.singing && <button type="button" onClick={singalong.toggleRecording} aria-pressed={singalong.recording} className={cn('btn btn-small', singalong.recording && 'btn-ink')}>{singalong.recording ? <Square aria-hidden className="size-4 fill-current" /> : <Circle aria-hidden className="size-4 fill-current" />}{singalong.recording ? 'Stop recording' : 'Record it'}</button>}
          <label className="ml-auto hidden items-center gap-2 sm:flex">
            <span className="sr-only">Your volume</span>
            <button type="button" onClick={() => setVolume(volume === 0 ? 0.8 : 0)} aria-label={volume === 0 ? 'Unmute' : 'Mute'}>{volume === 0 ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}</button>
            <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-24 cursor-pointer accent-press" />
          </label>
        </div>

        {listeners.length > 1 && (
          <div className="mt-4 flex items-center gap-3">
            <span className="flex -space-x-2">{listeners.slice(0, 6).map((one) => <FaceOf key={one.id} id={one.id} name={one.name} className="size-9" />)}</span>
            <span className="font-medium">{[...listeners.filter((one) => one.singing).map((one) => `${one.id === selfId ? 'You’re' : `${one.name} is`} singing`), ...(recorders.length ? [`${recorders.map((one) => (one.id === selfId ? 'you' : one.name)).join(' and ')} recording`] : [])].join(', ') || `${listeners.length} listening`}</span>
          </div>
        )}
        {recorders.length > 0 && listeners.length < 2 && <p className="mt-4 font-semibold">Recording</p>}
        {/* Not a button: the song is already in step, only muted until the browser sees a touch. */}
        {soundHeld && snapshot?.playing && <p role="status" className="mt-4 font-semibold">Tap anywhere to hear it.</p>}
        {trouble && <p role="alert" className="mt-4 rounded-[0.9rem] bg-press px-4 py-3 text-bone">{trouble}</p>}
      </div>
    </section>
  )
}
