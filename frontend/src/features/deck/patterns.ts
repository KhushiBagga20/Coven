/** What the robes are woven with. A saved card stores a position in this list, so only ever add to the end. */
export const PATTERNS = ['checks', 'stripes', 'harlequin', 'rays', 'scales', 'dots'] as const
export type Pattern = (typeof PATTERNS)[number]
