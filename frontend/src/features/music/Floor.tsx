import { useEffect, useRef, type RefObject } from 'react'

import { keyOf, type Ink } from '@/features/music/songInk'
import type { Pulse } from '@/features/music/usePulse'
import { calm } from '@/lib/motion'

type Colour = [number, number, number]
const toward = (from: Colour, to: Colour, by: number): Colour => [from[0] + (to[0] - from[0]) * by, from[1] + (to[1] - from[1]) * by, from[2] + (to[2] - from[2]) * by]
const css = (colour: Colour, alpha: number) => `rgb(${colour.map(Math.round).join(' ')} / ${alpha.toFixed(3)})`
/** The same square always gets the same number, so nothing has to be remembered between frames. */
const dice = (a: number, b: number, c: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
  return n - Math.floor(n)
}
const mod = (n: number, by: number) => ((n % by) + by) % by

/** Where the floor meets the wall, as a share of the height. */
const HORIZON = 0.56
/** How deep a square is, and how far back we bother drawing them. */
const DEEP = 0.3
const FAR = 9

/**
 * The room the record plays in: COVEN's board, laid down as a dancefloor.
 *
 * On every beat a ring of squares lights up and runs out across it, a few more
 * go off on their own, the lamps come up, and a wave leaves the record. The
 * floor itself rolls towards you half a square a beat, so it's always in time
 * even when you're not looking at the lights.
 */
export function Floor({ ink, artwork, read, playing, disc }: { ink: Ink; artwork: string | null; read: () => Pulse; playing: boolean; disc: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const haze = useRef<HTMLDivElement>(null)
  const wanted = useRef(ink)
  wanted.current = ink
  const shown = useRef<[Colour, Colour] | null>(null)

  useEffect(() => {
    const surface = canvas.current
    const paint = surface?.getContext('2d')
    if (!surface || !paint) return
    const still = calm()
    let [width, height, frame, then] = [0, 0, 0, 0]

    const draw = () => {
      const time = performance.now()
      const pulse = playing ? read() : { hit: 0, at: Math.floor(read().at) + 0.5 }
      const { hit } = still ? { hit: 0.35 } : pulse
      const at = still ? 0.4 : pulse.at
      const [count, part] = [Math.floor(at), at - Math.floor(at)]

      const by = playing && shown.current ? (then ? Math.min(1, (time - then) / 500) : 0) : 1
      then = time
      const goal: [Colour, Colour] = [keyOf(wanted.current).colour, keyOf({ hue: wanted.current.hue2, chroma: wanted.current.chroma2 }).colour]
      shown.current = shown.current ? [toward(shown.current[0], goal[0], by), toward(shown.current[1], goal[1], by)] : goal
      const [one, two] = shown.current

      const box = disc.current?.getBoundingClientRect()
      const own = surface.getBoundingClientRect()
      const middle = box?.width ? { x: box.left + box.width / 2 - own.left, y: box.top + box.height / 2 - own.top, r: box.width / 2 } : null
      const [centre, horizon] = [middle?.x ?? width / 2, height * HORIZON]
      paint.clearRect(0, 0, width, height)

      /* The floor. Rows run away from you; `z` is how far, 1 being the front edge. */
      const wide = Math.max(width / 8, 92)
      const rolled = still ? 0 : (count + part * part * (3 - 2 * part)) * 0.5
      const [step, slide] = [Math.floor(rolled), rolled - Math.floor(rolled)]
      const drop = height - horizon
      for (let row = -1; row < (FAR - 1) / DEEP; row += 1) {
        const near = 1 + (row + 1 - slide - 1) * DEEP
        const z = Math.max(1, near)
        const back = near + DEEP
        if (back <= 1) continue
        const [front, rear] = [horizon + drop / z, horizon + drop / back]
        const fog = Math.min(1, 2.6 / back) * Math.min(1, (FAR - back) / 2.5)
        if (fog <= 0) continue
        const [w, v] = [wide / z, wide / back]
        const from = Math.floor(-centre / v) - 1
        const to = Math.ceil((width - centre) / v) + 1
        for (let column = from; column < to; column += 1) {
          /* The same square as it comes nearer, whichever row it's got to. */
          const square = row + step
          const pale = mod(column + square, 2) === 0
          const reach = Math.hypot(column + 0.5, (back - 3.4) / DEEP * 0.8)
          let heat = 0
          for (let ago = 0; ago < 3; ago += 1) {
            const age = part + ago
            const strength = mod(count - ago, 4) === 0 ? 1 : 0.62
            heat += Math.max(0, 1 - Math.abs(reach - age * 4.6) / 2) * Math.exp(-age * 0.6) * strength * 1.25
          }
          if (dice(column, square, count) > 0.8) heat += 0.2 + hit * 0.9
          if (dice(column, square, count - 1) > 0.8) heat += Math.exp(-2.2 * (part + 0.3)) * 0.8
          const alpha = Math.min(0.92, heat * (pale ? 1 : 0.55)) * fog
          paint.beginPath()
          paint.moveTo(centre + column * w, front)
          paint.lineTo(centre + (column + 1) * w, front)
          paint.lineTo(centre + (column + 1) * v, rear)
          paint.lineTo(centre + column * v, rear)
          if (pale) {
            paint.fillStyle = `rgb(245 238 225 / ${(0.1 * fog).toFixed(3)})`
            paint.fill()
          }
          if (alpha > 0.015) {
            paint.fillStyle = css(dice(column, square, 9) > 0.62 ? two : one, alpha)
            paint.fill()
          }
        }
      }

      paint.globalCompositeOperation = 'lighter'
      /* Light pooling where the floor meets the wall. */
      const pool = paint.createRadialGradient(centre, horizon * 5, 0, centre, horizon * 5, drop * 0.9)
      pool.addColorStop(0, css(one, 0.3 + hit * 0.3))
      pool.addColorStop(1, css(one, 0))
      paint.save()
      paint.scale(1, 0.2)
      paint.fillStyle = pool
      paint.fillRect(0, horizon * 5 - drop, width, drop * 2)
      paint.restore()
      /* Lamps, up in the dark, swinging a bar at a time. */
      for (let lamp = 0; lamp < 6; lamp += 1) {
        const x = (width * (lamp + 0.5)) / 6
        const swing = Math.sin((at * Math.PI) / 8 + lamp * 1.9) * width * 0.16
        const [foot, half] = [x + swing + (width / 2 - x) * 0.25, width * 0.055]
        const lit = mod(lamp + count, 2) === 0 ? 0.1 + hit * 0.2 : 0.06
        const beam = paint.createLinearGradient(0, 0, 0, horizon * 1.25)
        const colour = lamp % 3 === 1 ? two : one
        beam.addColorStop(0, css(colour, lit))
        beam.addColorStop(1, css(colour, 0))
        paint.fillStyle = beam
        paint.beginPath()
        paint.moveTo(x - 5, -10)
        paint.lineTo(x + 5, -10)
        paint.lineTo(foot + half, horizon * 1.25)
        paint.lineTo(foot - half, horizon * 1.25)
        paint.fill()
      }
      /* What comes off the record. */
      if (middle && !still) {
        for (let ago = 0; ago < 2; ago += 1) {
          const age = part + ago
          paint.strokeStyle = css(ago % 2 ? two : one, 0.5 * Math.exp(-age * 2) * (playing ? 1 : 0))
          paint.lineWidth = 2.5
          paint.beginPath()
          paint.arc(middle.x, middle.y, middle.r * (1.03 + age * 0.34), 0, Math.PI * 2)
          paint.stroke()
        }
      }
      paint.globalCompositeOperation = 'source-over'
      disc.current?.style.setProperty('--beat', (playing ? hit : 0).toFixed(3))
      if (haze.current) haze.current.style.opacity = (0.62 + (playing ? hit : 0) * 0.22).toFixed(3)
    }

    const loop = () => {
      draw()
      frame = requestAnimationFrame(loop)
    }
    const fit = () => {
      /* It's all soft light, so it needn't be drawn at a screen's full sharpness. */
      const sharp = Math.min(1.5, window.devicePixelRatio || 1)
      width = surface.clientWidth
      height = surface.clientHeight
      surface.width = Math.round(width * sharp)
      surface.height = Math.round(height * sharp)
      paint.setTransform(sharp, 0, 0, sharp, 0, 0)
      draw()
    }
    const watcher = new ResizeObserver(fit)
    watcher.observe(surface)
    fit()
    if (playing && !still) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      watcher.disconnect()
    }
  }, [read, playing, disc, ink])

  return (
    <div aria-hidden className="floor">
      <div ref={haze} className="floor-haze">{artwork && <img key={artwork} src={artwork} alt="" className="arrive" />}</div>
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <span className="floor-shade" />
    </div>
  )
}
