import { BONE, mix, PRESS, RED } from '@/features/deck/inks'

export type MobiusColours = { a: string; aShade: string; b: string; bShade: string; pawn: string }

const tone = (a: string, b: string, pawn: string): MobiusColours => ({ a, aShade: mix(a, PRESS, 0.3), b, bShade: mix(b, PRESS, 0.45), pawn })

const GOLD = '#f4b740'

/** One strip: bone on one side, red on the other, which is the same side. */
export const MOBIUS_TONES = {
  day: tone(BONE, RED, GOLD),
  /** On red. */
  bright: tone(BONE, PRESS, GOLD),
} satisfies Record<string, MobiusColours>

export type MobiusTone = keyof typeof MOBIUS_TONES
