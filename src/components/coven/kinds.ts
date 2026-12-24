import type { Court } from '@/features/deck/CourtCard'
import type { Piece } from '@/features/deck/court'
import { CLOTH, hashOf, SUIT_ORDER } from '@/features/deck/inks'
import { PATTERNS } from '@/features/deck/patterns'
import { clashes } from '@/features/deck/player'

/** The kinds of space the server knows, what we call them, and which piece stands for each. */
export const SPACE_KINDS: { value: string; label: string; piece: Piece }[] = [
  { value: 'friends', label: 'Friends', piece: 'king' },
  { value: 'gaming', label: 'Gaming crew', piece: 'knight' },
  { value: 'study', label: 'Study group', piece: 'bishop' },
  { value: 'creator', label: 'Creator space', piece: 'queen' },
  { value: 'team', label: 'Project team', piece: 'pawn' },
  { value: 'family', label: 'Family', piece: 'rook' },
  { value: 'couple', label: 'Couple', piece: 'queen' },
]

export const kindLabel = (type: string) => SPACE_KINDS.find((kind) => kind.value === type)?.label ?? 'Space'

/**
 * A space's card. Its kind picks the piece; its id picks the suit and the robe,
 * so two friend groups look related and are still told apart at a glance.
 */
export function spaceCourt(type: string, id: string): Court {
  const seed = hashOf(id)
  const suit = seed % 4
  const cloth = (seed >>> 5) % CLOTH.length
  return {
    piece: SPACE_KINDS.find((kind) => kind.value === type)?.piece ?? 'king',
    suit: SUIT_ORDER[suit]!,
    cloth: CLOTH[clashes(suit, cloth) ? (cloth + 1) % CLOTH.length : cloth]!,
    pattern: PATTERNS[(seed >>> 11) % PATTERNS.length]!,
  }
}
