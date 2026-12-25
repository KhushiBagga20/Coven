import { useState } from 'react'

import { useMusic } from '@/features/music/MusicContext'
import { formatTime } from '@/features/music/types'
import { cn } from '@/lib/utils'

/** How far through the song the room is. Dragging it moves the song for everybody. */
export function SongTime({ className }: { className?: string }) {
  const { snapshot, send, position, duration } = useMusic()
  const [scrubbing, setScrubbing] = useState<number | null>(null)
  /* While a finger is down the bar follows the finger, not the room. */
  const shown = scrubbing ?? position
  const percent = duration > 0 ? Math.min(100, (shown / duration) * 100) : 0
  const commit = () => {
    if (scrubbing !== null) send('music:control', { action: 'seek', position: scrubbing })
    setScrubbing(null)
  }
  return (
    <div className={cn('flex items-center gap-3 font-medium tabular-nums', className)}>
      <span>{formatTime(shown)}</span>
      <label className="relative flex h-9 min-w-0 flex-1 items-center">
        <span className="sr-only">Where in the song</span>
        <span aria-hidden className="absolute inset-x-0 h-1.5 rounded-full bg-line" />
        <span aria-hidden className="absolute h-1.5 rounded-full bg-hearts" style={{ width: `${percent}%` }} />
        <input type="range" min={0} max={Math.max(1, duration)} step={0.5} value={shown} aria-valuetext={formatTime(shown)} disabled={!snapshot?.track || duration === 0} onChange={(event) => setScrubbing(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={() => setScrubbing(null)} className="scrub scrub-diamonds absolute inset-x-0 h-9 w-full" />
      </label>
      <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
    </div>
  )
}
