import { useEffect, useRef } from 'react'

import { calm } from '@/lib/motion'
import { cn } from '@/lib/utils'

const RED = { lit: '214 26 44', ember: '109 15 26' }
let ink = RED
/** Light the squares in something other than red, for as long as a song is on screen. Nothing puts it back. */
export const inkBoard = (lit?: string, ember?: string) => { ink = lit && ember ? { lit, ember } : RED }

/** How the floor lies: how far it's tipped back, and how close you stand to it as a share of its height. */
const TURN = Math.PI / 3
const NEAR = 1.3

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
 *
 * `floor` lays it down flat and runs it away from you, for standing people on.
 * The nearest edge is the bottom of whatever it's put in, and the light still
 * finds the square you're pointing at.
 */
export function Board({ className, live = true, floor = false }: { className?: string; live?: boolean; floor?: boolean }) {
  const holder = useRef<HTMLSpanElement>(null)
  const plane = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const [box, laid, surface] = [holder.current, plane.current, canvas.current]
    const paint = surface?.getContext('2d')
    if (!box || !laid || !surface || !paint) return
    let [columns, rows, square] = [0, 0, 78]
    let heat = new Float32Array(0)
    let rings: { column: number; row: number; since: number; reach: number }[] = []
    let frame = 0
    let before = 0

    const fit = () => {
      const width = box.clientWidth
      let height = box.clientHeight
      if (!width || !height) return
      if (floor) {
        laid.style.transform = `perspective(${height * NEAR}px) rotateX(${TURN}rad)`
        height = (height * NEAR) / (NEAR * Math.cos(TURN) + Math.sin(TURN))
        laid.style.height = `${height}px`
      }
      square = floor ? width / Math.max(7, Math.round(width / 62)) : squareFor(width)
      columns = Math.round(width / square)
      rows = Math.ceil(height / square)
      heat = new Float32Array(columns * rows)
      surface.width = Math.round(width)
      surface.height = Math.round(height)
      laid.style.setProperty('--sq', `${square}px`)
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
        paint.fillStyle = `rgb(${(column + row) % 2 ? ink.lit : ink.ember} / ${Math.min(0.9, value)})`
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
      let [across, down] = [x - edge.left, y - edge.top]
      if (floor) {
        /* Back from where it looks to be, to where it is on the floor. */
        const near = edge.height * NEAR
        down = (down * near) / (near * Math.cos(TURN) + down * Math.sin(TURN))
        across = edge.width / 2 + ((across - edge.width / 2) * (near - down * Math.sin(TURN))) / near
      }
      return { column: Math.min(columns - 1, Math.floor(across / square)), row: Math.min(rows - 1, Math.floor(down / square)) }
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
  }, [live, floor])

  return <span aria-hidden ref={holder} className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}><span ref={plane} className={cn('board absolute inset-x-0 top-0 h-full', floor && 'board-floor origin-top')}><canvas ref={canvas} className="absolute inset-0 size-full" /></span></span>
}
