import { INKS, mix } from '@/features/print/inks'

export type MobiusColours = { a: string; aShade: string; b: string; bShade: string; pawn: string }

const tone = (a: string, b: string, pawn: string): MobiusColours => ({ a, aShade: mix(a, INKS.ink, 0.28), b, bShade: mix(b, INKS.ink, 0.5), pawn })

/** One strip, inked for what it is printed on. */
export const MOBIUS_TONES = {
  /** On paper. */
  day: tone(INKS.card, INKS.blue, INKS.red),
  /** On ink. */
  night: tone(INKS.paper, INKS.blue, INKS.red),
  /** On blue. */
  blue: tone(INKS.paper, INKS.ink, INKS.red),
} satisfies Record<string, MobiusColours>

export type MobiusTone = keyof typeof MOBIUS_TONES
