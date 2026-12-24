import { useId, type ReactNode } from 'react'

import type { Piece } from './court'
import type { Suit } from './inks'

/**
 * Six chess pieces, in a box 100 wide.
 *
 * Each is drawn as a head that ends in a collar at y 66. Below that a card
 * gives it a robe, and an icon gives it a body and a base, so one drawing does
 * for both.
 */
const HEADS: Record<Piece, string> = {
  pawn: 'M50 12a19 19 0 0 1 11 34.5c-1 4 1 9 4 13H35c3-4 5-9 4-13A19 19 0 0 1 50 12Z',
  rook: 'M20 13h14v10h9V13h14v10h9V13h14v25c0 5-9 8-12 11l2 11H30l2-11c-3-3-12-6-12-11Z',
  bishop: 'M50 3a6 6 0 0 1 4 10.5c13 11 19 21 17 31-1 6-5 10-9 12l2 3H36l2-3c-4-2-8-6-9-12-2-10 4-20 17-31A6 6 0 0 1 50 3Z',
  queen: 'M16 14a5 5 0 0 1 4 8l12 17 3-22a5 5 0 1 1 7-1l8 20 8-20a5 5 0 1 1 7 1l3 22 12-17a5 5 0 1 1 6 1L75 50c-1 4-3 7-6 10H31c-3-3-5-6-6-10L14 23a5 5 0 0 1 2-9Z',
  king: 'M45 1h10v7h7v9h-7v7c13-5 28-1 28 12 0 11-10 16-14 24H31c-4-8-14-13-14-24 0-13 15-17 28-12v-7h-7V8h7Z',
  knight: 'M39 3l10 9c19 1 32 17 31 37-1 5-3 8-4 11H35c1-8 8-12 10-20-6 4-12 7-18 8-9 1-14-6-10-13l16-19c0-5 2-9 6-13Z',
}

/** The marks that make each one itself, cut in the dark. */
function Marks({ piece, line }: { piece: Piece; line: string }) {
  const stroke = { fill: 'none', stroke: line, strokeWidth: 3, strokeLinecap: 'round' as const }
  if (piece === 'bishop') return <path d="M59 19 47 37" {...stroke} strokeWidth={4} />
  if (piece === 'rook') return <path d="M35 47h30" {...stroke} />
  if (piece === 'queen') return <path d="M32 52h36" {...stroke} />
  if (piece === 'king') return <path d="M50 27v25M31 35c0 8 6 11 9 17M69 35c0 8-6 11-9 17" {...stroke} />
  if (piece === 'knight') return <><circle cx="39" cy="24" r="2.8" fill={line} /><path d="M22 39l3 1.5M57 18c9 5 14 15 13 30M50 21c8 5 12 13 11 25" {...stroke} strokeWidth={2.6} /></>
  return <path d="M41 47q9 4 18 0" {...stroke} />
}

/** A head and its collar, lit from the left. */
export function Head({ piece, light, shade, line, collar = light }: { piece: Piece; light: string; shade: string; line: string; collar?: string }) {
  const id = useId()
  const split = piece === 'knight' ? 62 : 54
  return (
    <g>
      <clipPath id={id}><path d={HEADS[piece]} /></clipPath>
      <path d={HEADS[piece]} fill={light} />
      <rect x={split} y="0" width="60" height="64" fill={shade} clipPath={`url(#${id})`} />
      <Marks piece={piece} line={line} />
      <path d="M31 57h38a5 5 0 0 1 0 10H31a5 5 0 0 1 0-10Z" fill={collar} />
      <path d="M54 57h15a5 5 0 0 1 0 10H54Z" fill={shade} />
    </g>
  )
}

/** The whole piece, standing on its base, in two tones. Drawn for scenes, inside somebody else's svg. */
export function Figure({ piece, light, shade, line }: { piece: Piece; light: string; shade: string; line: string }) {
  return (
    <g>
      <path d="M38 66h24c1 17 5 28 12 38H26c7-10 11-21 12-38Z" fill={light} />
      <path d="M54 66h8c1 17 5 28 12 38H54Z" fill={shade} />
      <path d="M22 102h56a6 6 0 0 1 6 6v12a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3v-12a6 6 0 0 1 6-6Z" fill={light} />
      <path d="M54 102h24a6 6 0 0 1 6 6v12a3 3 0 0 1-3 3H54Z" fill={shade} />
      <Head piece={piece} light={light} shade={shade} line={line} />
    </g>
  )
}

/** The whole piece, in one colour. For icons, where detail would only be noise. */
export function PieceIcon({ piece, className }: { piece: Piece; className?: string }) {
  return (
    <svg viewBox="0 0 100 124" aria-hidden className={className} fill="currentColor">
      <path d={HEADS[piece]} />
      <path d="M30 58h40a4.5 4.5 0 0 1 0 9H30a4.5 4.5 0 0 1 0-9ZM38 71h24c1 14 5 23 12 31H26c7-8 11-17 12-31ZM22 106h56a6 6 0 0 1 6 6v8a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3v-8a6 6 0 0 1 6-6Z" />
    </svg>
  )
}

const PIPS: Record<Suit, ReactNode> = {
  hearts: <path d="M12 21.5C5 15.7 1.8 12 1.8 8 1.8 4.7 4.3 2.4 7.2 2.4c2 0 3.7 1.1 4.8 3 1.1-1.9 2.8-3 4.8-3 2.9 0 5.4 2.3 5.4 5.6 0 4-3.2 7.7-10.2 13.5Z" />,
  diamonds: <path d="M12 1 20.8 12 12 23 3.2 12Z" />,
  spades: <path d="M12 1.3c5 5.6 9.8 8.6 9.8 13 0 3-2.3 4.9-4.8 4.9-1.5 0-2.8-.7-3.7-1.9.2 2.2 1 3.9 2.4 5.4H8.3c1.4-1.5 2.2-3.2 2.4-5.4-.9 1.2-2.2 1.9-3.7 1.9-2.5 0-4.8-1.9-4.8-4.9 0-4.4 4.8-7.4 9.8-13Z" />,
  clubs: <path d="M12 1.5a4.9 4.9 0 0 1 4 7.8 4.9 4.9 0 1 1-2.7 8.3c.2 2 1 3.7 2.3 5.1H8.4c1.3-1.4 2.1-3.1 2.3-5.1A4.9 4.9 0 1 1 8 9.3a4.9 4.9 0 0 1 4-7.8Z" />,
}

/** The bare shape, for drawing inside another picture. */
export const PipShape = ({ suit }: { suit: Suit }) => PIPS[suit]

export function Pip({ suit, className }: { suit: Suit; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">{PIPS[suit]}</svg>
}
