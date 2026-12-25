/**
 * A token bucket: `burst` moves at once, refilling smoothly over `windowMs`.
 *
 * For a socket that should keep up with a person and not with a script — a
 * quick run of messages or moves goes through, a flood does not.
 */
export function tokenBucket(burst: number, windowMs: number) {
  let tokens = burst
  let refilled = Date.now()
  return () => {
    const now = Date.now()
    tokens = Math.min(burst, tokens + ((now - refilled) / windowMs) * burst)
    refilled = now
    if (tokens < 1) return false
    tokens -= 1
    return true
  }
}

/**
 * Tell people something at most once every `ms`, and always tell them the last of it.
 *
 * Simply dropping what comes too soon would leave everyone looking at things
 * as they were just before the final change.
 */
export function atMostEvery(ms: number) {
  const told = new Map<string, number>()
  const waiting = new Set<string>()

  return (key: string, tell: () => void) => {
    if (waiting.has(key)) return
    const now = () => {
      waiting.delete(key)
      if (told.size > 200) told.clear()
      told.set(key, Date.now())
      tell()
    }
    const wait = (told.get(key) ?? 0) + ms - Date.now()
    if (wait <= 0) return now()
    waiting.add(key)
    setTimeout(now, wait).unref()
  }
}
