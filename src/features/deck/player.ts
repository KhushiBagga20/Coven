import type { Court } from './CourtCard'
import { PATTERNS } from './patterns'
import { CLOTH, hashOf, SUIT_ORDER, SUITS } from './inks'
import { PIECES } from './court'

/** Which card you are: five small choices, each a place in a list. */
export type PlayerCard = { piece: number; suit: number; cloth: number; pattern: number }
export type CardField = keyof PlayerCard
export const CARD_FIELDS: Record<CardField, number> = { piece: PIECES.length, suit: SUIT_ORDER.length, cloth: CLOTH.length, pattern: PATTERNS.length }
const ORDER = ['piece', 'suit', 'cloth', 'pattern'] as const

/**
 * A card as a short string: `k1.` and one base-36 digit per choice.
 *
 * It travels with presence in a field the server caps at 80 characters, and it
 * is what the account stores. The lists it points into only ever grow.
 */
const PREFIX = 'k1.'
export const encodeCard = (card: PlayerCard) => PREFIX + ORDER.map((field) => card[field].toString(36)).join('')

/** Null when it isn't a card, which includes the characters people had before there were cards. */
export function decodeCard(code: string | null | undefined): PlayerCard | null {
  if (!code || !/^k1\.[0-9a-z]{4,}$/.test(code)) return null
  const card = Object.fromEntries(ORDER.map((field, i) => [field, parseInt(code[PREFIX.length + i]!, 36) % CARD_FIELDS[field]])) as PlayerCard
  return legible(card)
}

/** A robe the same colour as the panel behind it would disappear. */
export const clashes = (suit: number, cloth: number) => CLOTH[cloth] === SUITS[SUIT_ORDER[suit]!].field

/** Swaps a robe nobody could see for the next one along. */
export function legible(card: PlayerCard): PlayerCard {
  return clashes(card.suit, card.cloth) ? { ...card, cloth: (card.cloth + 1) % CLOTH.length } : card
}

export function randomCard(random: () => number = Math.random): PlayerCard {
  return legible(Object.fromEntries(ORDER.map((field) => [field, Math.floor(random() * CARD_FIELDS[field])])) as PlayerCard)
}

/** The card somebody is dealt before they choose: always the same one, on everyone's screen, with nothing stored. */
export function dealtCard(userId: string): PlayerCard {
  let state = hashOf(userId)
  return randomCard(() => {
    state = Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9
    state ^= state >>> 13
    return (state >>> 0) / 4294967296
  })
}

/** The first code that reads, or the card they were dealt. */
export function cardFor(userId: string, ...codes: (string | null | undefined)[]): PlayerCard {
  for (const code of codes) {
    const card = decodeCard(code)
    if (card) return card
  }
  return dealtCard(userId)
}

export const courtOf = (card: PlayerCard): Court => ({ piece: PIECES[card.piece]!, suit: SUIT_ORDER[card.suit]!, cloth: CLOTH[card.cloth]!, pattern: PATTERNS[card.pattern]! })
