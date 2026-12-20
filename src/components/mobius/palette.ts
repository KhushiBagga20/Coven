export type MobiusColours = { a: string; aShade: string; b: string; bShade: string; pawn: string }

/** One strip, dressed for where it is. */
export const MOBIUS_TONES = {
  /** On ink, and on every full-screen stage. */
  night: { a: '#f8df8b', aShade: '#d3ae55', b: '#98a5ea', bShade: '#6572c4', pawn: '#fbf5e4' },
  /** On periwinkle and lilac. */
  day: { a: '#fcf8ec', aShade: '#d8cdee', b: '#4257b8', bShade: '#2c3a88', pawn: '#f8df8b' },
  /** On butter and cream. */
  lamp: { a: '#68b9b3', aShade: '#35807f', b: '#2f3f92', bShade: '#1b2050', pawn: '#f2a9c4' },
  /** For games. */
  board: { a: '#bfe8d2', aShade: '#86c3a5', b: '#46295f', bShade: '#2f1a43', pawn: '#f8df8b' },
} satisfies Record<string, MobiusColours>

export type MobiusTone = keyof typeof MOBIUS_TONES
