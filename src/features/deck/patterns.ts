/** What the robes are woven with. A saved card stores a position in this list, so only ever add to the end. */
export const PATTERNS = ['checks', 'stripes', 'harlequin', 'rays', 'scales', 'dots'] as const
export type Pattern = (typeof PATTERNS)[number]
export const PATTERN_NAMES: Record<Pattern, string> = { checks: 'Board', stripes: 'Stripes', harlequin: 'Harlequin', rays: 'Rays', scales: 'Scales', dots: 'Dots' }
