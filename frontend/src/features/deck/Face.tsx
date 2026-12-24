import { cn } from '@/lib/utils'
import { CourtCard, CourtChip } from './CourtCard'
import { cardFor, courtOf, type PlayerCard } from './player'

/** Somebody, at the size of a name: their piece on their colour. `live` adds the dot for being here. */
export function Face({ card, name, className, live = false }: { card: PlayerCard; name?: string; className?: string; live?: boolean }) {
  return (
    <span className={cn('relative inline-block aspect-square shrink-0', className)} role={name ? 'img' : undefined} aria-label={name}>
      <CourtChip court={courtOf(card)} className="block size-full overflow-hidden rounded-[28%]" />
      {live && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-[30%] min-h-2.5 min-w-2.5 rounded-full border-2 border-void bg-candle" />}
    </span>
  )
}

/**
 * Whose card is whose, for screens that only know an id.
 *
 * Games, calls and the queue get people from the server as `{ id, name }`. The
 * space knows the rest, so it notes it here as presence changes, and any seat
 * at any table can show the right card without threading it through ten games.
 */
const known = new Map<string, PlayerCard>()
export function noteCards(people: { id: string; card: PlayerCard }[]) {
  for (const person of people) known.set(person.id, person.card)
}
export function FaceOf({ id, name, className }: { id: string; name?: string; className?: string }) {
  return <Face card={known.get(id) ?? cardFor(id)} name={name} className={className} />
}
/** The whole card, for when somebody has won something. */
export function CardOf({ id, name, className }: { id: string; name?: string; className?: string }) {
  return <CourtCard court={courtOf(known.get(id) ?? cardFor(id))} title={name} className={className} />
}
