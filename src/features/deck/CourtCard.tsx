import { useId, type ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { BONE, mix, PRESS, RED, SUITS, type Suit } from './inks'
import { PIECE_LETTERS, type Piece } from './court'
import type { Pattern } from './patterns'
import { Head, PipShape } from './pieces'
import { Prop, type PropName } from './props'

export type Court = {
  piece: Piece
  suit: Suit
  cloth: string
  pattern: Pattern
  /** Something in its hand. */
  prop?: PropName
  /** The corner, when it isn't the piece's own letter. */
  index?: string
}

/** What the pattern is woven in: dark on a light robe, light on a dark one. */
const threadFor = (cloth: string) => (cloth === BONE ? RED : cloth === SUITS.spades.field ? mix(cloth, BONE, 0.82) : cloth === RED ? '#8f0f1d' : mix(cloth, PRESS, 0.8))

function Weave({ id, pattern, cloth, thread }: { id: string; pattern: Pattern; cloth: string; thread: string }) {
  const box = (w: number, h: number, art: ReactNode, turn?: number) => (
    <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={turn ? `rotate(${turn})` : undefined}><rect width={w} height={h} fill={cloth} />{art}</pattern>
  )
  if (pattern === 'checks') return box(24, 24, <path d="M0 0h12v12H0zM12 12h12v12H12z" fill={thread} />)
  if (pattern === 'stripes') return box(18, 18, <path d="M0 0h9v18H0z" fill={thread} />, 45)
  if (pattern === 'harlequin') return box(24, 36, <path d="M12 0l12 18-12 18L0 18z" fill={thread} />)
  if (pattern === 'scales') return box(24, 24, <path d="M0 0a12 12 0 0 0 24 0zM-12 12a12 12 0 0 0 24 0zM12 12a12 12 0 0 0 24 0z" fill="none" stroke={thread} strokeWidth="4" />)
  if (pattern === 'dots') return box(20, 20, <><circle cx="5" cy="5" r="4" fill={thread} /><circle cx="15" cy="15" r="4" fill={thread} /></>)
  return box(400, 400, null)
}

/** One half of the figure, down to the line where it meets its reflection. Centre of the card is 0,0. */
function Half({ court, id }: { court: Court; id: string }) {
  const { field, stock } = SUITS[court.suit]
  const thread = threadFor(court.cloth)
  /* On a bone field the piece is cut from the suit instead, so it still stands out. */
  const own = field === BONE ? stock : BONE
  const line = own === SUITS.clubs.stock ? BONE : PRESS
  return (
    <g>
      <path d="M-38 -40Q-90 -30 -90 40H90Q90 -30 38 -40Z" stroke={field === SUITS.spades.field ? BONE : PRESS} strokeWidth="3" fill={court.pattern === 'rays' ? court.cloth : `url(#${id})`} />
      {court.pattern === 'rays' && <g fill={thread}>{[-80, -56, -32, -8, 16, 40, 64].map((a) => <path key={a} d={`M0 -44L${Math.sin((a * Math.PI) / 180) * 150} ${-44 + Math.cos((a * Math.PI) / 180) * 150}L${Math.sin(((a + 12) * Math.PI) / 180) * 150} ${-44 + Math.cos(((a + 12) * Math.PI) / 180) * 150}Z`} />)}</g>}
      <g transform="translate(-80 -145) scale(1.6)"><Head piece={court.piece} light={own} shade={own === BONE ? mix(BONE, field, 0.36) : mix(own, own === RED ? PRESS : BONE, own === RED ? 0.36 : 0.16)} line={line} /></g>
      {court.prop && <g transform="translate(16 -112)"><Prop name={court.prop} /></g>}
    </g>
  )
}

/**
 * A playing card whose court is a chess set.
 *
 * Drawn the way a court card is: the same half twice, the second upside down,
 * so it reads from either side of the table.
 */
export function CourtCard({ court, className, title }: { court: Court; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '')
  const { stock, field } = SUITS[court.suit]
  const thread = threadFor(court.cloth)
  const half = <Half court={court} id={`w${id}`} />
  const index = court.index ?? PIECE_LETTERS[court.piece]
  const corner = (
    <g fill={stock === BONE ? (field === RED ? RED : PRESS) : BONE}>
      <text x="25" y="45" textAnchor="middle" fontSize={index.length > 1 ? 27 : 34} fontWeight="800" letterSpacing="-1" style={{ fontFamily: 'var(--font-title)', fontStretch: '80%' }}>{index}</text>
      <g transform="translate(13.5 52) scale(0.96)"><PipShape suit={court.suit} /></g>
    </g>
  )
  return (
    <svg viewBox="0 0 250 350" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} className={cn('playing-card', className)}>
      <defs>
        <Weave id={`w${id}`} pattern={court.pattern} cloth={court.cloth} thread={thread} />
        <clipPath id={`f${id}`}><rect x="44" y="22" width="162" height="306" rx="10" /></clipPath>
        <clipPath id={`t${id}`}><path d="M-81 -160H81V-22L-81 22Z" /></clipPath>
      </defs>
      <rect width="250" height="350" rx="20" fill={stock} />
      {stock === SUITS.clubs.stock && <rect x="1.5" y="1.5" width="247" height="347" rx="18.5" fill="none" stroke={mix(stock, BONE, 0.3)} strokeWidth="3" />}
      <g clipPath={`url(#f${id})`}>
        <rect x="44" y="22" width="162" height="306" fill={field} />
        <g transform="translate(125 175)">
          <g transform="rotate(180)"><g clipPath={`url(#t${id})`}>{half}</g></g>
          <g clipPath={`url(#t${id})`}>{half}</g>
          <path d="M-81 22L81 -22" stroke={PRESS} strokeWidth="5" />
        </g>
      </g>
      {corner}
      <g transform="rotate(180 125 175)">{corner}</g>
    </svg>
  )
}

/** Somebody's card at the size of a fingernail: the head, the robe, the ink. */
export function CourtChip({ court, className }: { court: Court; className?: string }) {
  const id = useId().replace(/:/g, '')
  const thread = threadFor(court.cloth)
  return (
    <svg viewBox="-84 -150 168 168" aria-hidden className={className} preserveAspectRatio="xMidYMid slice">
      <defs><Weave id={`c${id}`} pattern={court.pattern} cloth={court.cloth} thread={thread} /></defs>
      <rect x="-95" y="-160" width="190" height="190" fill={SUITS[court.suit].field} />
      <Half court={{ ...court, prop: undefined }} id={`c${id}`} />
    </svg>
  )
}

/** The other side. The whole deck shares one back: a board, seen through a diamond. */
export function CardBack({ className, ink = RED, bare = false, fill = false }: { className?: string; ink?: string; /** No eye in the middle, for when something else goes there. */ bare?: boolean; /** Any shape, not just a card's: the weave runs to the edges of whatever it's put in. */ fill?: boolean }) {
  const id = useId().replace(/:/g, '')
  const weave = <defs><pattern id={`b${id}`} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="translate(125 175) rotate(45)"><rect width="26" height="26" fill={PRESS} /><path d="M0 0h13v13H0zM13 13h13v13H13z" fill={ink} /></pattern></defs>
  if (fill) return <svg aria-hidden className={cn('size-full', className)}>{weave}<rect width="100%" height="100%" fill={`url(#b${id})`} /></svg>
  return (
    <svg viewBox="0 0 250 350" aria-hidden className={cn('playing-card', className)}>
      {weave}
      <rect width="250" height="350" rx="20" fill={BONE} />
      <rect x="14" y="14" width="222" height="322" rx="10" fill={`url(#b${id})`} />
      {!bare && <>
        <circle cx="125" cy="175" r="44" fill={BONE} />
        <path fillRule="evenodd" d="M125 145a30 30 0 1 0 0 60a30 30 0 1 0 0-60Zm0 19a11 11 0 1 1 0 22a11 11 0 1 1 0-22Z" fill={PRESS} />
      </>}
    </svg>
  )
}
