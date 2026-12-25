import { Circle, Heart, ListMusic, Mic, Pause, Play, Quote, SkipBack, SkipForward, Square, Volume2, VolumeX } from 'lucide-react'

import { FaceOf } from '@/features/people/Face'
import { Disc } from '@/features/music/Disc'
import { LoopButton } from '@/features/music/LoopButton'
import { useMusic } from '@/features/music/MusicContext'
import { SongTime } from '@/features/music/SongTime'
import { cn } from '@/lib/utils'

export type Beside = 'words' | 'songs' | null

/**
 * The song, in the middle of the room.
 *
 * Split by who a control belongs to. Play, seek and skip are the room's, and
 * move the song for everybody. The row underneath (the words, the songs,
 * singing, volume) is yours alone and never leaves this browser.
 */
export function Deck({ liked, onToggleLike, beside, onBeside, hasWords, selfId }: {
  liked: boolean
  onToggleLike: () => void
  /** What's open next to the record. */
  beside: Beside
  onBeside: (next: Beside) => void
  hasWords: boolean
  selfId: string | undefined
}) {
  const { snapshot, queue, send, soundHeld, elsewhere, playPause, error, volume, setVolume, singalong } = useMusic()
  const track = snapshot?.track ?? null
  const listeners = snapshot?.listeners ?? []
  const recorders = listeners.filter((one) => one.recording)
  const trouble = error ?? singalong.error
  const waiting = queue.filter((one) => one.id !== track?.id).length
  const pill = 'btn btn-small bg-elevated/70! aria-pressed:bg-chalk! aria-pressed:text-void'
  const toggle = (which: 'words' | 'songs') => onBeside(beside === which ? null : which)
  return (
    <section aria-label="On now" className="m-auto flex w-full max-w-[42rem] flex-col items-center px-5 py-5 text-center">
      <Disc className="w-[max(11rem,min(78%,29rem,calc(100dvh-var(--tabs)-21.5rem)))]" />

      <h2 className="title mt-7 line-clamp-2 text-balance pb-1 text-[clamp(1.7rem,3.6vw,3.3rem)] leading-[0.98]">{track?.title}</h2>
      <p className="mt-1.5 max-w-full truncate text-[1.1rem] text-mist">{[track?.artist, track?.album].filter(Boolean).join(', ') || ' '}</p>

      <SongTime className="mt-3 w-full max-w-[34rem]" />

      <div className="mt-1 flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={onToggleLike} disabled={!track} aria-label={liked ? 'Take it off your liked songs' : 'Like this song'} aria-pressed={liked} className="btn btn-icon btn-quiet"><Heart aria-hidden className={cn('size-6', liked && 'fill-hearts text-hearts')} /></button>
        <button type="button" onClick={() => snapshot && send('music:previous', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The one before" className="btn btn-icon btn-quiet"><SkipBack aria-hidden className="size-6 fill-current" /></button>
        <button type="button" onClick={playPause} disabled={!track} aria-label={snapshot?.playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-main btn-icon size-17 rounded-full">{snapshot?.playing ? <Pause aria-hidden className="size-7 fill-current" /> : <Play aria-hidden className="size-7 translate-x-px fill-current" />}</button>
        <button type="button" onClick={() => snapshot && send('music:next', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The next one" className="btn btn-icon btn-quiet"><SkipForward aria-hidden className="size-6 fill-current" /></button>
        <LoopButton />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => toggle('songs')} aria-pressed={beside === 'songs'} className={pill}><ListMusic aria-hidden className="size-4.5" /> {waiting ? `Songs, ${waiting} up next` : 'Songs'}</button>
        {hasWords && <button type="button" onClick={() => toggle('words')} aria-pressed={beside === 'words'} className={pill}><Quote aria-hidden className="size-4.5" /> Words</button>}
        <button type="button" onClick={singalong.toggleSinging} aria-pressed={singalong.singing} className={pill}><Mic aria-hidden className="size-4.5" /> {singalong.singing ? 'Stop singing' : 'Sing along'}</button>
        {/* Only while a microphone is open: recording the music on its own is just copying the file. */}
        {singalong.singing && <button type="button" onClick={singalong.toggleRecording} aria-pressed={singalong.recording} className={pill}>{singalong.recording ? <Square aria-hidden className="size-4 fill-current" /> : <Circle aria-hidden className="size-4 fill-current" />}{singalong.recording ? 'Stop recording' : 'Record it'}</button>}
        <label className="ml-1 hidden items-center gap-2 sm:flex">
          <span className="sr-only">Your volume</span>
          <button type="button" onClick={() => setVolume(volume === 0 ? 0.8 : 0)} aria-label={volume === 0 ? 'Unmute' : 'Mute'}>{volume === 0 ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}</button>
          <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-24 cursor-pointer accent-hearts" />
        </label>
        {listeners.length > 1 && (
          <span className="ml-1 flex items-center gap-2.5">
            <span className="flex -space-x-2">{listeners.slice(0, 5).map((one) => <FaceOf key={one.id} id={one.id} name={one.name} className="size-8" />)}</span>
            <span className="font-medium">{[...listeners.filter((one) => one.singing).map((one) => `${one.id === selfId ? 'You’re' : `${one.name} is`} singing`), ...(recorders.length ? [`${recorders.map((one) => (one.id === selfId ? 'you' : one.name)).join(' and ')} recording`] : [])].join(', ') || `${listeners.length} listening`}</span>
          </span>
        )}
      </div>

      {recorders.length > 0 && listeners.length < 2 && <p className="mt-3 font-semibold">Recording</p>}
      {/* Not a button: the song is already in step, only muted until the browser sees a touch. */}
      {soundHeld && !elsewhere && snapshot?.playing && <p role="status" className="mt-3 font-semibold">Tap anywhere to hear it.</p>}
      {elsewhere && <p role="status" className="mt-3 font-semibold">Playing in your other tab. Press anywhere to hear it here.</p>}
      {trouble && <p role="alert" className="mt-3 rounded-[0.9rem] bg-press px-4 py-3 text-bone">{trouble}</p>}
    </section>
  )
}
