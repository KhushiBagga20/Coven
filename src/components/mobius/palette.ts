import { BONE, mix, PRESS, SUITS } from '@/features/deck/inks'

export type MobiusColours = { a: string; aShade: string; b: string; bShade: string; pawn: string }

const tone = (a: string, b: string, pawn: string): MobiusColours => ({ a, aShade: mix(a, PRESS, 0.3), b, bShade: mix(b, PRESS, 0.45), pawn })

/** One strip, cut from whichever suit it is waiting for. */
export const MOBIUS_TONES = {
  day: tone(BONE, SUITS.spades.ink, SUITS.diamonds.ink),
  hearts: tone(BONE, SUITS.hearts.ink, SUITS.clubs.ink),
  diamonds: tone(BONE, SUITS.diamonds.ink, SUITS.clubs.ink),
  clubs: tone(BONE, SUITS.clubs.ink, SUITS.diamonds.ink),
  /** On a bright card. */
  bright: tone(BONE, PRESS, SUITS.diamonds.ink),
} satisfies Record<string, MobiusColours>

export type MobiusTone = keyof typeof MOBIUS_TONES
