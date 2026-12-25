import type { RefObject } from 'react'

import { coverCrop, useSharpCover } from '@/features/music/Record'
import { useMusic } from '@/features/music/MusicContext'
import { cn } from '@/lib/utils'

/** The record itself, with the cover for a label. Floor.tsx gives it the beat; tapping along sets one. */
export function Disc({ disc, onTap, className }: { disc: RefObject<HTMLButtonElement | null>; onTap: (() => void) | null; className?: string }) {
  const { snapshot } = useMusic()
  const cover = useSharpCover(snapshot?.track?.artwork ?? null)
  return (
    <button ref={disc} type="button" disabled={!onTap} onPointerDown={onTap ?? undefined} onKeyDown={(event) => { if (onTap && !event.repeat && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); onTap() } }} aria-label="Tap along to set the beat" className={cn('disc', className)}>
      <span className="disc-glow" />
      <span className="disc-vinyl" style={{ animation: 'music-spin 9s linear infinite', animationPlayState: snapshot?.playing ? 'running' : 'paused' }}>
        <span key={cover} className="arrive absolute inset-[15%] overflow-hidden rounded-full">
          {cover
            ? <img src={cover} alt="" draggable={false} className="size-full object-cover" style={coverCrop(cover)} />
            : <svg viewBox="0 0 100 100" className="size-full"><rect width="100" height="100" fill="var(--tint)" /><path d="M50 0a50 50 0 0 1 0 100z" fill="var(--tint-2)" /><circle cx="50" cy="50" r="24" fill="#f5eee1" /></svg>}
        </span>
      </span>
      <span className="disc-shine" />
      <span className="absolute size-[4.5%] rounded-full bg-void shadow-[0_0_0_3px_rgb(245_238_225/0.85)]" />
    </button>
  )
}
