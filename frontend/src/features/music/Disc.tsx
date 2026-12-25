import { useRef } from 'react'

import { coverCrop, useSharpCover } from '@/features/music/Record'
import { useMusic } from '@/features/music/MusicContext'
import { useBeat } from '@/features/music/useBeat'
import { cn } from '@/lib/utils'

/** The record itself, with the cover for a label. It turns, it glows in the song's colour, and the board lights up from under it. */
export function Disc({ className }: { className?: string }) {
  const { snapshot, analyserSource } = useMusic()
  const disc = useRef<HTMLDivElement>(null)
  const playing = !!snapshot?.playing
  useBeat(disc, snapshot?.track?.source === 'file' ? analyserSource : null, playing)
  const cover = useSharpCover(snapshot?.track?.artwork ?? null)
  return (
    <div ref={disc} aria-hidden className={cn('disc', className)}>
      <span className="disc-glow" />
      <div className="disc-vinyl" style={{ animation: 'music-spin 9s linear infinite', animationPlayState: playing ? 'running' : 'paused' }}>
        <span key={cover} className="arrive absolute inset-[17%] overflow-hidden rounded-full">
          {cover
            ? <img src={cover} alt="" draggable={false} className="size-full object-cover" style={coverCrop(cover)} />
            : <svg viewBox="0 0 100 100" className="size-full"><rect width="100" height="100" fill="var(--tint)" /><path d="M50 0a50 50 0 0 1 0 100z" fill="var(--tint-2)" /><circle cx="50" cy="50" r="24" fill="#f5eee1" /></svg>}
        </span>
      </div>
      <span className="disc-shine" />
      <span className="absolute size-[4.5%] rounded-full bg-void shadow-[0_0_0_3px_rgb(245_238_225/0.85)]" />
    </div>
  )
}
