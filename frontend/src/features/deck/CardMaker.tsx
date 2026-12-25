import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { PIECE_NAMES, PIECES } from './court'
import { CourtChip } from './CourtCard'
import { CLOTH, CLOTH_NAMES, SUIT_ORDER, SUITS } from './inks'
import { PATTERN_NAMES, PATTERNS } from './patterns'
import { PieceIcon } from './pieces'
import { clashes, courtOf, legible, type CardField, type PlayerCard } from './player'

/** The four choices that make a card. What you press is on the card in the next frame. */
export function CardMaker({ card, onChange, className }: { card: PlayerCard; onChange: (card: PlayerCard) => void; className?: string }) {
  const row = (field: CardField, label: string, names: readonly string[], draw: (i: number) => ReactNode, look: string) => (
    <div className="border-t border-line py-4 lg:py-3.5">
      <p className="mb-2.5 flex items-baseline justify-between gap-4"><span className="font-semibold">{label}</span><span className="text-mist">{names[card[field]]}</span></p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-6 max-sm:gap-1.5">
        {names.map((name, i) => {
          const clash = field === 'cloth' && clashes(card.suit, i)
          return <button key={name} type="button" role="radio" aria-checked={card[field] === i} aria-label={name} title={clash ? 'That’s the colour behind the piece' : name} disabled={clash} onClick={() => onChange(legible({ ...card, [field]: i }))} className={cn('tile max-sm:aspect-square max-sm:size-auto', look)}>{draw(i)}</button>
        })}
      </div>
    </div>
  )
  return (
    <div className={cn('border-b border-line', className)}>
      {row('piece', 'Piece', PIECES.map((piece) => PIECE_NAMES[piece]), (i) => <PieceIcon piece={PIECES[i]!} className="h-10 sm:h-12" />, 'sm:size-16')}
      {row('suit', 'Colours', SUIT_ORDER.map((suit) => SUITS[suit].look), (i) => <span className="h-9 w-6.5 rounded-[0.35rem] border-4 ring-1 ring-dusk/50" style={{ background: SUITS[SUIT_ORDER[i]!].field, borderColor: SUITS[SUIT_ORDER[i]!].stock }} />, 'sm:size-14')}
      {row('cloth', 'Robe', CLOTH_NAMES, (i) => <span className="size-8 rounded-full ring-1 ring-dusk/50" style={{ background: CLOTH[i] }} />, 'sm:size-13')}
      {row('pattern', 'Weave', PATTERNS.map((pattern) => PATTERN_NAMES[pattern]), (i) => <CourtChip court={courtOf({ ...card, pattern: i })} className="size-12 rounded-[0.55rem] max-sm:size-[80%]" />, 'sm:size-15')}
    </div>
  )
}
