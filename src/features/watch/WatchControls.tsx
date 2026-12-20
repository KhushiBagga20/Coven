import { useState, type ReactNode } from 'react'
import { DropdownMenu } from 'radix-ui'
import {
  Captions,
  Languages,
  Maximize,
  Minimize,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react'

import {
  formatTime,
  RATES,
  type AudioTrackInfo,
  type SubtitleTrack,
  type WatchSnapshot,
} from '@/features/watch/types'

/**
 * The control bar.
 *
 * Everyone in the room gets the same controls — there is no host — so every
 * press here is a request to the server, never a local state change. The bar
 * reflects what the room decided, not what this person clicked.
 */
export function WatchControls({
  snapshot,
  position,
  duration,
  hasNext,
  isFullscreen,
  audioTracks,
  audioTrack,
  onAudioTrackChange,
  subtitles,
  subtitleTrack,
  onSubtitleTrackChange,
  onPlayPause,
  onSeek,
  onRate,
  onSkip,
  onToggleFullscreen,
  disabled,
  markers = [],
}: {
  snapshot: WatchSnapshot
  position: number
  duration: number
  hasNext: boolean
  isFullscreen: boolean
  /** Empty when the source has nothing to choose between. */
  audioTracks: AudioTrackInfo[]
  audioTrack: number
  /** Personal, not sent to the room — see the note in `WatchStage`. */
  onAudioTrackChange: (id: number) => void
  /** Empty when nothing was published with this video. */
  subtitles: SubtitleTrack[]
  /** Index into `subtitles`, or -1 for off. */
  subtitleTrack: number
  onSubtitleTrackChange: (index: number) => void
  onPlayPause: () => void
  onSeek: (seconds: number) => void
  onRate: (rate: number) => void
  onSkip: () => void
  onToggleFullscreen: () => void
  disabled: boolean
  /** Moments pinned in this film, drawn on the bar and clickable. */
  markers?: { id: string; position: number; emoji: string; label: string }[]
}) {
  /* While a scrub is in progress the bar shows the finger, not the room —
     otherwise incoming snapshots would drag the thumb out from under it. */
  const [scrubbing, setScrubbing] = useState<number | null>(null)
  const shown = scrubbing ?? position
  const known = duration > 0
  const progress = known ? Math.min(100, (shown / duration) * 100) : 0

  return (
    <div className="pointer-events-auto pt-2">
      <div className="flex items-center gap-3.5 tabular-nums">
        <span className="shrink-0 font-medium">{formatTime(shown)}</span>
        <div className="relative flex h-11 flex-1 items-center">
          <div className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-elevated"><div className="h-full rounded-full bg-vermilion" style={{ width: `${progress}%` }} /></div>
          {known && markers.map((marker) => (
            <button key={marker.id} type="button" onClick={() => onSeek(marker.position)} aria-label={marker.label} title={marker.label} className="absolute bottom-[calc(50%+0.3rem)] z-10 grid size-7 -translate-x-1/2 place-items-center rounded-full text-[1.05rem] leading-none transition-transform hover:-translate-y-1" style={{ left: `${Math.min(100, (marker.position / duration) * 100)}%` }}><span aria-hidden>{marker.emoji}</span></button>
          ))}
          <input
            type="range"
            min={0}
            max={known ? duration : 100}
            step={0.1}
            value={shown}
            disabled={disabled || !known}
            aria-label="Where in the film"
            aria-valuetext={formatTime(shown)}
            onChange={(event) => setScrubbing(Number(event.target.value))}
            onPointerUp={() => {
              if (scrubbing !== null) onSeek(scrubbing)
              setScrubbing(null)
            }}
            /*
              Any key that moved the thumb commits the seek — not just the
              arrows. A range input also answers Home, End, PageUp and PageDown,
              and listing only the arrows meant those four moved the handle and
              then silently threw the seek away, which is a keyboard user
              scrubbing to no effect.
            */
            onKeyUp={() => {
              if (scrubbing === null) return
              onSeek(scrubbing)
              setScrubbing(null)
            }}
            /* Tabbing away mid-scrub would otherwise leave the bar following a
               drag that is no longer happening. */
            onBlur={() => setScrubbing(null)}
            className="absolute inset-x-0 h-11 w-full cursor-pointer appearance-none rounded-full bg-transparent disabled:cursor-default [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-chalk [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-chalk"
          />
        </div>
        <span className="shrink-0 text-mist">{known ? formatTime(duration) : '--:--'}</span>
      </div>

      <div className="flex items-center gap-2 pb-2">
        <button type="button" onClick={onPlayPause} disabled={disabled} aria-label={snapshot.playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-ink btn-icon size-13">{snapshot.playing ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 translate-x-px fill-current" />}</button>
        <button type="button" onClick={onSkip} disabled={disabled || !hasNext} aria-label="Skip to the next one" className="btn btn-icon btn-quiet"><SkipForward aria-hidden className="size-5" /></button>
        <div className="flex-1" />
        {subtitles.length > 0 && <Pick label="Subtitles" disabled={disabled} icon={<Captions aria-hidden className="size-5" />} value={subtitleTrack} onPick={onSubtitleTrackChange} options={[{ value: -1, label: 'None' }, ...subtitles.map((track, index) => ({ value: index, label: track.label }))]} />}
        {audioTracks.length > 1 && <Pick label="Language" disabled={disabled} icon={<Languages aria-hidden className="size-5" />} value={audioTrack} onPick={onAudioTrackChange} options={audioTracks.map((track) => ({ value: track.id, label: track.label }))} />}
        <Pick label="Speed" disabled={disabled} icon={<span className="font-semibold tabular-nums">{snapshot.rate}×</span>} value={snapshot.rate} onPick={onRate} options={RATES.map((rate) => ({ value: rate, label: rate === 1 ? 'Normal' : `${rate}×` }))} />
        <button type="button" onClick={onToggleFullscreen} aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'} className="btn btn-icon btn-quiet">{isFullscreen ? <Minimize aria-hidden className="size-5" /> : <Maximize aria-hidden className="size-5" />}</button>
      </div>
    </div>
  )
}

/**
 * One choice from a short list. Not portalled: in full screen only what's
 * inside the player is drawn, and a menu on the body would be invisible.
 */
function Pick({ label, icon, options, value, onPick, disabled }: { label: string; icon: ReactNode; options: { value: number; label: string }[]; value: number; onPick: (value: number) => void; disabled: boolean }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger disabled={disabled} aria-label={label} title={label} className="btn btn-icon btn-quiet w-auto min-w-11 px-2.5">{icon}</DropdownMenu.Trigger>
      <DropdownMenu.Content side="top" align="end" sideOffset={8} className="z-50 max-h-72 min-w-40 overflow-y-auto rounded-[1.1rem] border-[1.5px] border-chalk bg-void p-1.5 text-chalk">
        <DropdownMenu.RadioGroup value={String(value)} onValueChange={(next) => onPick(Number(next))}>
          {options.map((option) => <DropdownMenu.RadioItem key={option.value} value={String(option.value)} className="cursor-pointer rounded-[0.75rem] px-3.5 py-2 font-medium outline-none data-[highlighted]:bg-elevated data-[state=checked]:bg-chalk data-[state=checked]:text-void">{option.label}</DropdownMenu.RadioItem>)}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}
