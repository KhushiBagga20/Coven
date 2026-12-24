import type { CSSProperties, ReactNode } from 'react'

import { cn } from '@/lib/utils'
import type { Suit } from './inks'
import { Pip } from './pieces'

/**
 * A card you can write on.
 *
 * Answers, dares, words to draw and steps to follow are all cards, with the
 * rank and suit in the corners like any other. The suit decides the stock:
 * hearts and spades are bone, diamonds red, clubs black.
 */
export function Card({ suit, rank, className, style, children }: { suit: Suit; rank: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const corner = <span aria-hidden className="card-corner">{rank}<Pip suit={suit} /></span>
  return <span data-suit={suit} className={cn('card', className)} style={style}>{children}{corner}{corner}</span>
}

/**
 * A card with a picture on it: a film, a poster, a record sleeve. The shape
 * comes from the picture, so nothing gets cropped to look like a card.
 */
export function PictureCard({ src, suit, rank, className, children, fallback }: {
  src?: string | null
  suit: Suit
  rank: string
  /** Its shape, e.g. `aspect-video`. */
  className?: string
  /** Laid over the picture. */
  children?: ReactNode
  fallback?: ReactNode
}) {
  const notch = <span aria-hidden className="notch">{rank}<Pip suit={suit} /></span>
  return (
    <span className={cn('picture-card', className)}>
      <span className="art">
        {fallback ?? <Pip suit={suit} className="w-[22%] min-w-8" />}
        {src && <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" onError={(event) => { event.currentTarget.hidden = true }} />}
        {children}
      </span>
      {notch}{notch}
    </span>
  )
}

/** What goes in the corner of something with a name: its first letter or number. */
export const rankOf = (title: string) => title.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? 'A'
