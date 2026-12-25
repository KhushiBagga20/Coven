import { useEffect, useState } from 'react'

/**
 * One copy of COVEN is heard at a time.
 *
 * Every open tab of a space plays the space's song or film, each a fraction of
 * a second from the others, and two of those together sound like an echo. So
 * the tabs of one browser pass a single lock between them: whoever holds it
 * plays, and the rest stay quiet and in step.
 *
 * The tab you're using has it. Coming to another one, or pressing anything in
 * it, takes the lock over. Closing the one that had it hands it to the next in
 * line, because the browser lets go of a closed tab's locks by itself.
 *
 * Without the Locks API every tab is heard, which is how it always was.
 */
export function useHeard(what: 'music' | 'film', active: boolean) {
  const [heard, setHeard] = useState(true)

  useEffect(() => {
    if (!active || !navigator.locks) return
    let over = false
    let holding = false
    let letGo: (() => void) | undefined
    let queue: AbortController | undefined

    const ask = (now: boolean) => {
      queue?.abort()
      queue = now ? undefined : new AbortController()
      let had = false
      navigator.locks
        .request(`coven-${what}`, now ? { steal: true } : { signal: queue!.signal }, () => {
          if (over) return undefined
          had = holding = true
          setHeard(true)
          return new Promise<void>((resolve) => { letGo = resolve })
        })
        .catch(() => {
          /* Only being pushed out matters here; giving up a place in the queue lands here too. */
          if (over || !had) return
          holding = false
          setHeard(false)
          ask(false)
        })
    }
    const take = () => { if (!holding) ask(true) }
    const back = () => { if (document.hasFocus()) take() }

    if (document.hasFocus()) take()
    else {
      setHeard(false)
      ask(false)
    }
    window.addEventListener('focus', take)
    window.addEventListener('pointerdown', take, true)
    document.addEventListener('visibilitychange', back)
    return () => {
      over = true
      window.removeEventListener('focus', take)
      window.removeEventListener('pointerdown', take, true)
      document.removeEventListener('visibilitychange', back)
      queue?.abort()
      letGo?.()
      setHeard(true)
    }
  }, [what, active])

  return heard
}
