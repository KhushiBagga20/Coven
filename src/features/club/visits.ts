/**
 * Where you have been lately, on this device.
 *
 * Kept here because the server cannot say: it touches a membership every time
 * a list is watched, not only when somebody walks in.
 */
const key = (userId: string) => `coven.visits.${userId}`

export type Visits = Record<string, number>

export function readVisits(userId: string | undefined): Visits {
  if (!userId) return {}
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(userId)) ?? '{}')
    return value && typeof value === 'object' ? (value as Visits) : {}
  } catch {
    return {}
  }
}

export function noteVisit(userId: string, roomId: string) {
  try {
    const recent = Object.entries({ ...readVisits(userId), [roomId]: Date.now() }).sort(([, a], [, b]) => b - a).slice(0, 20)
    localStorage.setItem(key(userId), JSON.stringify(Object.fromEntries(recent)))
  } catch {
    /* Private mode: "recently" just stays empty. */
  }
}

export function ago(time: number, now = Date.now()) {
  const minutes = Math.round((now - time) / 60_000)
  if (minutes < 2) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}
