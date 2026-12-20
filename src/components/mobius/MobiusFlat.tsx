import { useEffect, useRef } from 'react'

import { HALF_WIDTH, isDark, ribbon, type Vec } from './math'
import type { MobiusColours } from './palette'

const ALONG = 126
const STRIPS = [-1, -0.5, 0, 0.5, 1]

/**
 * The same strip, drawn with a 2D canvas.
 *
 * Costs nothing to load, so it is what shows while three.js is still on its
 * way, and it is the whole loader on a device without WebGL. Quads are sorted
 * back to front and painted in flat tones, which happens to be exactly how the
 * rest of COVEN is shaded.
 */
export function MobiusFlat({ colours, still = false, className }: { colours: MobiusColours; still?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let frame = 0

    const draw = (time: number) => {
      const box = canvas.clientWidth || 120
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const size = Math.round(box * ratio)
      if (canvas.width !== size) {
        canvas.width = size
        canvas.height = size
      }
      ctx.clearRect(0, 0, size, size)

      const spin = still ? 0.5 : time * 0.00042
      const slide = still ? 0 : time * 0.00005
      const tilt = 0.98
      const place = ([x, y, z]: Vec): Vec => {
        const [cs, sn] = [Math.cos(spin), Math.sin(spin)]
        const [x1, z1] = [x * cs + z * sn, z * cs - x * sn]
        const [ct, st] = [Math.cos(tilt), Math.sin(tilt)]
        return [x1, y * ct - z1 * st, y * st + z1 * ct]
      }
      const scale = size * 0.315

      const quads: { z: number; fill: string; points: Vec[] }[] = []
      for (let i = 0; i < ALONG; i += 1) {
        for (let k = 0; k < STRIPS.length - 1; k += 1) {
          const [a, b] = [STRIPS[k]! * HALF_WIDTH, STRIPS[k + 1]! * HALF_WIDTH]
          const [u0, u1] = [i / ALONG, (i + 1) / ALONG]
          const points = [place(ribbon(u0, a, 0)), place(ribbon(u1, a, 0)), place(ribbon(u1, b, 0)), place(ribbon(u0, b, 0))]
          const [p, q, , s] = points as [Vec, Vec, Vec, Vec]
          const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as Vec
          const e2 = [s[0] - p[0], s[1] - p[1], s[2] - p[2]] as Vec
          let n: Vec = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
          const length = Math.hypot(...n) || 1
          /* One-sided, so there is no outward: always light the face we see. */
          const face = n[2] < 0 ? -1 : 1
          n = n.map((value) => (value / length) * face) as Vec
          const lit = n[0] * -0.5 + n[1] * 0.68 + n[2] * 0.54 > 0.5
          const dark = isDark((u0 + u1) / 2 + slide, (a + b) / 2)
          quads.push({
            z: (p[2] + points[2]![2]) / 2,
            fill: dark ? (lit ? colours.b : colours.bShade) : lit ? colours.a : colours.aShade,
            points,
          })
        }
      }
      quads.sort((one, two) => one.z - two.z)
      ctx.lineWidth = ratio
      ctx.lineJoin = 'round'
      for (const quad of quads) {
        ctx.beginPath()
        quad.points.forEach(([x, y, z], i) => {
          const near = 1 + z * 0.1
          const px = size / 2 + x * scale * near
          const py = size / 2 - y * scale * near
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        })
        ctx.closePath()
        ctx.fillStyle = quad.fill
        ctx.strokeStyle = quad.fill
        ctx.fill()
        ctx.stroke()
      }
      if (!still) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [colours, still])

  return <canvas ref={ref} aria-hidden className={className} style={{ width: '100%', aspectRatio: '1' }} />
}
