import { useMemo } from 'react'

import { cn, type CSSVars } from '@/lib/utils'
import { drawFigure, drawGhost, useArt } from './drawing'
import type { Look } from './look'

/**
 * Somebody, head to foot.
 *
 * Everyone is drawn to one scale, so a person sitting down is shorter than a
 * person standing up. `--tall` is how high somebody standing is; the figure
 * works out its own size from that.
 */
export function Figure({ look, pulling, mood = 'idle', delay = 0, className }: {
  look: Look
  /** A face to make for a moment, instead of their own. */
  pulling?: number
  /** Breathing, or moving to the music. */
  mood?: 'idle' | 'dancing' | 'still'
  /** Seconds, so a row of people don't all breathe at once. */
  delay?: number
  className?: string
}) {
  const art = useArt()
  const drawn = useMemo(() => (art ? drawFigure(look, art, pulling) : null), [look, art, pulling])
  /* Before the drawings arrive, the room somebody will take up. */
  const { left, top, right, bottom } = drawn?.box ?? { left: 0, top: 0, right: 1000, bottom: 3000 }
  const [width, height] = [right - left, bottom - top]
  return (
    <svg
      viewBox={`${left} ${top} ${width} ${height}`}
      aria-hidden
      data-mood={mood}
      className={cn('figure', className)}
      style={{ '--w': width / 3000, '--h': height / 3000, '--wait': `${-delay}s` } as CSSVars}
    >
      {drawn && (
        <g className="figure-body">
          <g className="figure-head"><g transform="translate(225 0)" dangerouslySetInnerHTML={{ __html: drawn.headEdge }} /></g>
          <g dangerouslySetInnerHTML={{ __html: drawn.body }} />
          <g className="figure-head"><g transform="translate(225 0)" dangerouslySetInnerHTML={{ __html: drawn.head }} /></g>
        </g>
      )}
    </svg>
  )
}

/** Somebody who isn't here yet: only their outline. */
export function Ghost({ look, className }: { look: Look; className?: string }) {
  const art = useArt()
  if (!art) return <span className={cn('figure', className)} style={{ '--w': 0.38, '--h': 1 } as CSSVars} />
  const { box, outline } = drawGhost(look, art)
  const [width, height] = [box.right - box.left, box.bottom - box.top]
  return <svg viewBox={`${box.left} ${box.top} ${width} ${height}`} aria-hidden className={cn('figure', className)} style={{ '--w': width / 3000, '--h': height / 3000 } as CSSVars} dangerouslySetInnerHTML={{ __html: outline }} />
}
