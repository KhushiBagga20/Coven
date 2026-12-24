import { Pip } from '@/features/deck/pieces'
import { SUITS, type Suit } from '@/features/deck/inks'
import { cn } from '@/lib/utils'

/** A dotted disc to stand something in front of, the way a poster would. */
export function Disc({ ink, className }: { ink: string; className?: string }) {
  return <span aria-hidden className={cn('disc block aspect-square rounded-full', className)} style={{ backgroundColor: ink }} />
}

/** A poker chip with a suit on it. */
export function Chip({ suit, className }: { suit: Suit; className?: string }) {
  const { ink } = SUITS[suit]
  return (
    <span aria-hidden className={cn('chip relative grid aspect-square place-items-center rounded-full bg-bone', className)}>
      <svg viewBox="0 0 100 100" className="absolute inset-0"><circle cx="50" cy="50" r="42" fill="none" stroke={ink} strokeWidth="16" strokeDasharray="22 22" /><circle cx="50" cy="50" r="31" fill="none" stroke="var(--color-press)" strokeWidth="1.5" strokeDasharray="2 4" /></svg>
      <span className="relative size-[34%]" style={{ color: ink }}><Pip suit={suit} className="size-full" /></span>
    </span>
  )
}
