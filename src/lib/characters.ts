import { cardFor, encodeCard, type PlayerCard } from '@/features/deck/player'

/**
 * Who somebody is at the table, in the shape the rest of the app passes around.
 * `id` is the card's code, which is what presence carries.
 */
export type Character = { id: string; card: PlayerCard }

/** The first code that reads, or the card their id always deals them. */
export function characterFor(userId: string, ...codes: (string | null | undefined)[]): Character {
  const card = cardFor(userId, ...codes)
  return { id: encodeCard(card), card }
}
