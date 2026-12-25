/**
 * The order somebody asked for, made safe to save.
 *
 * Ids that are not in the list are dropped rather than trusted, and anything
 * the caller left out keeps its relative place at the end: they may have been
 * looking at the list as it was before somebody else added to it, and putting
 * things in order should never lose one.
 */
export function mergeOrder(current: string[], wanted: string[]): string[] {
  const known = new Set(current)
  return [...new Set([...wanted.filter((id) => known.has(id)), ...current])]
}
