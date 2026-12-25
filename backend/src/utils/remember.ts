/**
 * Ask once, and let everyone who wants the same answer share it.
 *
 * A room of six wants the same thing at the same moment, and wants it again a
 * minute later. The first one asks; anyone who asks meanwhile waits for that
 * same answer; anyone after is given it from memory until it is `ttlMs` old.
 * A failure is not remembered, so the next person tries again.
 */
export function remember<T>(ttlMs: number, max: number) {
  const kept = new Map<string, { until: number; answer: Promise<T> }>()

  return (key: string, ask: () => Promise<T>): Promise<T> => {
    const found = kept.get(key)
    if (found && found.until > Date.now()) return found.answer
    kept.delete(key)

    /* Oldest first: a Map keeps the order things were put in it. */
    if (kept.size >= max) kept.delete(kept.keys().next().value!)
    const entry = { until: Date.now() + ttlMs, answer: ask() }
    kept.set(key, entry)
    entry.answer.catch(() => {
      if (kept.get(key) === entry) kept.delete(key)
    })
    return entry.answer
  }
}
