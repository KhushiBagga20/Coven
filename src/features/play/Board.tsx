import { useEffect, useRef } from 'react'

import { calm } from '@/lib/motion'
import { cn } from '@/lib/utils'

const LIT = '214 26 44'
const EMBER = '109 15 26'

/** How wide a square is on a board this wide, so a whole number of them fit. */
export const squareFor = (width: number) => width / Math.max(5, Math.round(width / 78))

type Ripple = (x: number, y: number, reach?: number) => void
const boards = new Set<Ripple>()
/** Drop something on the board: the squares light up outwards from there. Window coordinates. */
export const ripple: Ripple = (x, y, reach) => boards.forEach((board) => board(x, y, reach))

/**
 * A chessboard under everything. Squares light up as you cross them, and
 * pressing sends a ring of light out across the board.
 *
 * The board itself is one CSS gradient. The light is a canvas that draws only
 * while something is lit, so a still page costs nothing.
 */
export function Board({ className, live = true }: { className?: string; live?: boolean }) {
  const holder = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const [box, surface] = [holder.current, canvas.current]
    const paint = surface?.getContext('2d')
    if (!box || !surface || !paint) return
    let [columns, rows, square] = [0, 0, 78]
    let heat = new Float32Array(0)
    let rings: { column: number; row: number; since: number; reach: number }[] = []
    let frame = 0
    let before = 0

    const fit = () => {
      const { width, height } = box.getBoundingClientRect()
      if (!width || !height) return
      square = squareFor(width)
      columns = Math.round(width / square)
      rows = Math.ceil(height / square)
      heat = new Float32Array(columns * rows)
      surface.width = Math.round(width)
      surface.height = Math.round(height)
      box.style.setProperty('--sq', `${square}px`)
    }
    fit()
    const watcher = new ResizeObserver(fit)
    watcher.observe(box)
    if (!live || calm()) return () => watcher.disconnect()

    const draw = (now: number) => {
      const step = Math.min(50, now - before)
      before = now
      rings = rings.filter((ring) => (now - ring.since) / 55 < ring.reach + 2)
      for (const ring of rings) {
        const radius = (now - ring.since) / 55
        const strength = 1 - radius / (ring.reach + 2)
        for (let row = Math.max(0, Math.floor(ring.row - radius - 1)); row <= Math.min(rows - 1, ring.row + radius + 1); row += 1)
          for (let column = Math.max(0, Math.floor(ring.column - radius - 1)); column <= Math.min(columns - 1, ring.column + radius + 1); column += 1) {
            const off = Math.abs(Math.hypot(column - ring.column, row - ring.row) - radius)
            const at = row * columns + column
            if (off < 0.6) heat[at] = Math.max(heat[at]!, strength * 0.8)
          }
      }
      paint.clearRect(0, 0, surface.width, surface.height)
      let warm = rings.length > 0
      const cool = Math.exp(-step / 360)
      for (let i = 0; i < heat.length; i += 1) {
        const value = heat[i]!
        if (value < 0.02) { heat[i] = 0; continue }
        warm = true
        const [column, row] = [i % columns, Math.floor(i / columns)]
        const side = square * (0.55 + 0.45 * Math.min(1, value * 1.6))
        paint.fillStyle = `rgb(${(column + row) % 2 ? LIT : EMBER} / ${Math.min(0.9, value)})`
        paint.fillRect((column + 0.5) * square - side / 2, (row + 0.5) * square - side / 2, side, side)
        heat[i] = value * cool
      }
      frame = warm ? requestAnimationFrame(draw) : 0
    }
    const wake = () => {
      if (frame) return
      before = performance.now()
      frame = requestAnimationFrame(draw)
    }
    const at = (x: number, y: number) => {
      const edge = box.getBoundingClientRect()
      if (x < edge.left || x >= edge.right || y < edge.top || y >= edge.bottom) return null
      return { column: Math.min(columns - 1, Math.floor((x - edge.left) / square)), row: Math.floor((y - edge.top) / square) }
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const spot = at(event.clientX, event.clientY)
      if (!spot) return
      heat[spot.row * columns + spot.column] = 0.95
      wake()
    }
    const drop: Ripple = (x, y, reach = 5) => {
      const spot = at(x, y)
      if (!spot) return
      rings.push({ ...spot, since: performance.now(), reach })
      wake()
    }
    const press = (event: PointerEvent) => drop(event.clientX, event.clientY)
    boards.add(drop)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press, { passive: true })
    return () => {
      boards.delete(drop)
      watcher.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
    }
  }, [live])

  return <span aria-hidden ref={holder} className={cn('board pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}><canvas ref={canvas} className="absolute inset-0 size-full" /></span>
}
