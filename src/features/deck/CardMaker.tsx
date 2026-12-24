import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { PIECE_NAMES, PIECES } from './court'
import { CourtChip } from './CourtCard'
import { CLOTH, CLOTH_NAMES, SUIT_ORDER, SUITS } from './inks'
import { PATTERN_NAMES, PATTERNS } from './patterns'
import { PieceIcon, Pip } from './pieces'
import { courtOf, type CardField, type PlayerCard } from './player'

const tile = 'grid place-items-center rounded-[1rem] bg-deep transition-colors hover:bg-elevated aria-checked:bg-chalk aria-checked:text-void'

/** The four choices that make a card. What you press is on the card in the next frame. */
export function CardMaker({ card, onChange, className }: { card: PlayerCard; onChange: (card: PlayerCard) => void; className?: string }) {
  const row = (field: CardField, label: string, names: readonly string[], draw: (i: number) => ReactNode, look: string) => (
    <div>
      <p className="mb-2.5 flex items-baseline justify-between gap-4"><span className="font-semibold">{label}</span><span className="text-mist">{names[card[field]]}</span></p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2.5">
        {names.map((name, i) => {
          /* The robe and the card can't be the same colour, or the robe vanishes. */
          const clash = field === 'cloth' && i === card.suit
          return <button key={name} type="button" role="radio" aria-checked={card[field] === i} aria-label={name} title={clash ? 'That’s the colour of the card itself' : name} disabled={clash} onClick={() => onChange(field === 'suit' && card.cloth === i ? { ...card, suit: i, cloth: (i + 1) % 4 } : { ...card, [field]: i })} className={cn(tile, look, 'disabled:opacity-25')}>{draw(i)}</button>
        })}
      </div>
    </div>
  )
  return (
    <div className={cn('space-y-8', className)}>
      {row('piece', 'Piece', PIECES.map((piece) => PIECE_NAMES[piece]), (i) => <PieceIcon piece={PIECES[i]!} className="h-14" />, 'size-22')}
      {row('suit', 'Suit', SUIT_ORDER.map((suit) => SUITS[suit].name), (i) => <span style={{ color: SUITS[SUIT_ORDER[i]!].ink }}><Pip suit={SUIT_ORDER[i]!} className="size-9" /></span>, 'size-18')}
      {row('cloth', 'Robe', CLOTH_NAMES, (i) => <span className="size-9 rounded-full ring-1 ring-black/40" style={{ background: CLOTH[i] }} />, 'size-14')}
      {row('pattern', 'Weave', PATTERNS.map((pattern) => PATTERN_NAMES[pattern]), (i) => <CourtChip court={courtOf({ ...card, pattern: i })} className="size-15 rounded-[0.8rem]" />, 'size-18')}
    </div>
  )
}
