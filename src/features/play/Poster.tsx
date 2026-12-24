import { cn, type CSSVars } from '@/lib/utils'

/**
 * One line, as big as it can be.
 *
 * Sized from how long the words are, against the width of the nearest
 * `@container`, so a name of any length stays on its line. `share` is how much
 * of that width it may have, for a line with something next to it.
 */
export function Poster({ text, as: Tag = 'h1', most = 9, share = 98, className }: { text: string; as?: 'h1' | 'h2' | 'p'; most?: number; share?: number; className?: string }) {
  return <Tag className={cn('title title-xl whitespace-nowrap', className)} style={{ fontSize: `min(${most}rem, calc(${share}cqw / ${Math.max(4, text.length) * 0.475}))` } as CSSVars}>{text}</Tag>
}
