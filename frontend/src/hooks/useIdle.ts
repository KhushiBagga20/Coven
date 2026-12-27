import { useEffect, useState, type RefObject } from 'react'

/** Whether nobody has touched, moved over or typed into an element for a while. Only watches while `on`. */
export function useIdle(target: RefObject<HTMLElement | null>, on: boolean, after = 4000) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    const element = target.current
    if (!on || !element) return
    let timer = 0
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), after)
    }
    const signs = ['pointermove', 'pointerdown', 'wheel', 'focusin'] as const
    wake()
    for (const sign of signs) element.addEventListener(sign, wake, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      for (const sign of signs) element.removeEventListener(sign, wake)
      window.removeEventListener('keydown', wake)
      setIdle(false)
    }
  }, [target, on, after])
  return idle
}
