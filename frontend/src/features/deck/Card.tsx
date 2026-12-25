import type { CSSProperties, ReactNode } from 'react'

import { cn } from '@/lib/utils'
import type { Suit } from './inks'
import { PieceIcon } from './pieces'

/**
 * A card you can write on: answers, dares, words to draw, steps to follow.
 *
 * Nothing in the corners. The suit only decides the stock: hearts and spades
 * are bone, diamonds red, clubs black.
 */
export function Card({ suit, className, style, children }: { suit: Suit; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return <span data-suit={suit} className={cn('card', className)} style={style}>{children}</span>
}

/**
 * A card with a picture on it: a film, a poster, a record sleeve. The shape
 * comes from the picture, so nothing gets cropped to look like a card.
 */
export function PictureCard({ src, className, children, fallback }: {
  src?: string | null
  /** Its shape, e.g. `aspect-video`. */
  className?: string
  /** Laid over the picture. */
  children?: ReactNode
  /** For when there is no picture. */
  fallback?: ReactNode
}) {
  return (
    <span className={cn('picture-card', className)}>
      <span className="art">
        {fallback ?? <PieceIcon piece="knight" className="h-[46%] max-h-20" />}
        {src && <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" onError={(event) => { event.currentTarget.hidden = true }} />}
        {children}
      </span>
    </span>
  )
}
