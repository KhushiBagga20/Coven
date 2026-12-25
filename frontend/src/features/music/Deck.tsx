import { Circle, Heart, ListMusic, Mic, Pause, Play, Quote, SkipBack, SkipForward, Square, Volume2, VolumeX } from 'lucide-react'

import { FaceOf } from '@/features/people/Face'
import { LoopButton } from '@/features/music/LoopButton'
import { useMusic } from '@/features/music/MusicContext'
import { SongTime } from '@/features/music/SongTime'
import { cn } from '@/lib/utils'

export type Beside = 'words' | 'songs' | null

/**
 * Everything you press, along the foot of the room and always in sight.
 *
 * Split by who a control belongs to. The middle is the room's, and moves the
 * song for everybody. The ends (the songs, the words, singing, volume) are
 * yours alone and never leave this browser.
 */
export function Deck({ liked, onToggleLike, beside, onBeside, hasWords, selfId }: {
  liked: boolean
  onToggleLike: () => void
  /** What's open in the room with the record. */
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
  const pill = 'btn btn-small bg-press/45! backdrop-blur-md hover:bg-press/70! aria-pressed:bg-chalk! aria-pressed:text-void'
  const toggle = (which: 'words' | 'songs') => onBeside(beside === which ? null : which)
  const doing = [...listeners.filter((one) => one.singing).map((one) => `${one.id === selfId ? 'You’re' : `${one.name} is`} singing`), ...(recorders.length ? [`${recorders.map((one) => (one.id === selfId ? 'you' : one.name)).join(' and ')} recording`] : [])].join(', ')
  const note = trouble ?? (elsewhere ? 'Playing in your other tab. Press anywhere to hear it here.' : soundHeld && snapshot?.playing ? 'Tap anywhere to hear it.' : null)
  return (
    <section aria-label="On now" className="relative z-10 mx-auto w-full max-w-[66rem] shrink-0 px-4 pb-3 sm:px-7">
      {/* Not a button: the song is already in step, only muted until the browser sees a touch. */}
      {note && <p role={trouble ? 'alert' : 'status'} className="mx-auto mb-1 w-fit rounded-[0.8rem] bg-press px-4 py-2 text-center font-semibold text-bone">{note}</p>}
      <SongTime />
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-2.5 md:grid-cols-[1fr_auto_1fr]">
        <div className="col-span-2 flex items-center justify-center gap-2 sm:gap-3 md:order-2 md:col-span-1">
          <button type="button" onClick={onToggleLike} disabled={!track} aria-label={liked ? 'Take it off your liked songs' : 'Like this song'} aria-pressed={liked} className="btn btn-icon btn-quiet"><Heart aria-hidden className={cn('size-6', liked && 'fill-hearts text-hearts')} /></button>
          <button type="button" onClick={() => snapshot && send('music:previous', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The one before" className="btn btn-icon btn-quiet"><SkipBack aria-hidden className="size-6 fill-current" /></button>
          <button type="button" onClick={playPause} disabled={!track} aria-label={snapshot?.playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-main btn-icon size-16 rounded-full">{snapshot?.playing ? <Pause aria-hidden className="size-7 fill-current" /> : <Play aria-hidden className="size-7 translate-x-px fill-current" />}</button>
          <button type="button" onClick={() => snapshot && send('music:next', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The next one" className="btn btn-icon btn-quiet"><SkipForward aria-hidden className="size-6 fill-current" /></button>
          <LoopButton />
        </div>
        <div className="flex min-w-0 items-center gap-3 md:order-1">
          <button type="button" onClick={() => toggle('songs')} aria-pressed={beside === 'songs'} className={cn(pill, 'shrink-0')}><ListMusic aria-hidden className="size-4.5" /> Songs{waiting ? `, ${waiting}` : ''}</button>
          {listeners.length > 1 && (
            <span className="flex min-w-0 items-center gap-2.5 max-md:hidden" title={listeners.map((one) => one.name).join(', ')}>
              <span className="flex shrink-0 -space-x-2">{listeners.slice(0, 5).map((one) => <FaceOf key={one.id} id={one.id} name={one.name} className="size-8" />)}</span>
              <span className="truncate font-medium max-lg:sr-only">{doing || `${listeners.length} listening`}</span>
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-2 md:order-3">
          {hasWords && <button type="button" onClick={() => toggle('words')} aria-pressed={beside === 'words'} className={pill}><Quote aria-hidden className="size-4.5" /> Words</button>}
          <button type="button" onClick={singalong.toggleSinging} aria-pressed={singalong.singing} className={pill}><Mic aria-hidden className="size-4.5" /> {singalong.singing ? 'Stop' : 'Sing'}</button>
          {/* Only while a microphone is open: recording the music on its own is just copying the file. */}
          {singalong.singing && <button type="button" onClick={singalong.toggleRecording} aria-pressed={singalong.recording} aria-label={singalong.recording ? 'Stop recording' : 'Record it'} title={singalong.recording ? 'Stop recording' : 'Record it'} className={pill}>{singalong.recording ? <Square aria-hidden className="size-4 fill-current" /> : <Circle aria-hidden className="size-4 fill-hearts text-hearts" />}</button>}
          <label className="ml-1 hidden items-center gap-2 lg:flex">
            <span className="sr-only">Your volume</span>
            <button type="button" onClick={() => setVolume(volume === 0 ? 0.8 : 0)} aria-label={volume === 0 ? 'Unmute' : 'Mute'}>{volume === 0 ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}</button>
            <input type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-20 cursor-pointer accent-hearts" />
          </label>
        </div>
      </div>
    </section>
  )
}
