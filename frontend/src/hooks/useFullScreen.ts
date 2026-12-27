import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Give one element the whole screen, and say whether it has it.
 *
 * iPhones only allow that for a video. There (and anywhere else that refuses, or
 * never answers) `filled` is true instead: the element should cover the page, which is as
 * close as it gets. Escape leaves either one.
 */
export function useFullScreen(target: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false)
  const [filled, setFilled] = useState(false)

  const waiting = useRef(0)
  useEffect(() => () => window.clearTimeout(waiting.current), [])

  useEffect(() => {
    const onChange = () => {
      const ours = !!target.current && document.fullscreenElement === target.current
      window.clearTimeout(waiting.current)
      setNative(ours)
      if (ours) setFilled(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [target])

  useEffect(() => {
    if (!filled) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) setFilled(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [filled])

  const toggle = useCallback(() => {
    const element = target.current
    if (filled) setFilled(false)
    else if (element && document.fullscreenElement === element) void document.exitFullscreen().catch(() => undefined)
    else if (!element?.requestFullscreen) setFilled(true)
    else {
      const fill = () => { window.clearTimeout(waiting.current); setFilled(true) }
      window.clearTimeout(waiting.current)
      waiting.current = window.setTimeout(fill, 900)
      element.requestFullscreen().catch(fill)
    }
  }, [filled, target])

  return { full: native || filled, filled, toggle }
}
