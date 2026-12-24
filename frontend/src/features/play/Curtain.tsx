import { useCallback, useEffect, useRef } from 'react'
import { Link, useNavigate, type LinkProps, type NavigateOptions } from 'react-router-dom'

import { calm, pressPoint } from '@/lib/motion'

const COVER = 300
const CLEAR = 380
let flooding: ((run: () => void) => void) | null = null

/** Change the page behind a wave of chess squares, starting from wherever was just pressed. */
export const flood = (run: () => void) => (flooding && !calm() ? flooding(run) : run())

export function useGo() {
  const navigate = useNavigate()
  return useCallback((to: string, options?: NavigateOptions) => flood(() => navigate(to, options)), [navigate])
}

/** A link that goes there behind the wave. Still a real link: it opens in a new tab like any other. */
export function Go({ to, onClick, replace, state, ...rest }: Omit<LinkProps, 'to'> & { to: string }) {
  const go = useGo()
  return (
    <Link
      to={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        go(to, { replace, state })
      }}
      {...rest}
    />
  )
}

/** The wave itself. One of these, at the top of the app. */
export function Curtain() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = canvas.current
    const paint = surface?.getContext('2d')
    if (!surface || !paint) return
    let frame = 0
    let timers: number[] = []
    let busy = false
    flooding = (run) => {
      if (busy) return run()
      busy = true
      const [width, height] = [window.innerWidth, window.innerHeight]
      const from = pressPoint()
      const square = Math.max(56, Math.ceil(width / 15))
      surface.width = width
      surface.height = height
      surface.style.display = 'block'
      const squares: { x: number; y: number; far: number; red: boolean }[] = []
      const reach = Math.hypot(Math.max(from.x, width - from.x), Math.max(from.y, height - from.y))
      for (let row = 0; row * square < height; row += 1)
        for (let column = 0; column * square < width; column += 1) {
          const [x, y] = [(column + 0.5) * square, (row + 0.5) * square]
          squares.push({ x, y, far: Math.min(1, Math.hypot(x - from.x, y - from.y) / reach), red: (row + column) % 2 === 0 })
        }
      const began = performance.now()
      let cleared = Infinity
      const draw = (now: number) => {
        paint.clearRect(0, 0, width, height)
        for (const { x, y, far, red } of squares) {
          const grown = Math.min(1, Math.max(0, (now - began - far * COVER * 0.6) / (COVER * 0.4)))
          const gone = Math.min(1, Math.max(0, (now - cleared - far * CLEAR * 0.55) / (CLEAR * 0.45)))
          const side = square * (1 - (1 - grown) ** 3) * (1 - gone ** 2)
          if (side < 1) continue
          paint.fillStyle = red ? '#d61a2c' : '#141010'
          paint.fillRect(x - side / 2 - 0.5, y - side / 2 - 0.5, side + 1, side + 1)
        }
        frame = requestAnimationFrame(draw)
      }
      frame = requestAnimationFrame(draw)
      /* On timers, not frames: a tab in the background stops drawing, and the page must still change. */
      timers = [
        window.setTimeout(run, COVER),
        window.setTimeout(() => { cleared = performance.now() }, COVER + 70),
        window.setTimeout(() => {
          cancelAnimationFrame(frame)
          surface.style.display = 'none'
          busy = false
        }, COVER + 70 + CLEAR + 30),
      ]
    }
    return () => {
      flooding = null
      cancelAnimationFrame(frame)
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[250] hidden size-full" />
}
