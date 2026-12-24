import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'

import { calm, SPRING } from '@/lib/motion'

const NIGHT = [
  { at: '8:00', what: 'One episode' },
  { at: '8:50', what: 'Fine, one more' },
  { at: '9:45', what: 'Whose song was that?' },
  { at: '10:30', what: 'Guess the Song' },
  { at: '12:10', what: 'Best of three' },
  { at: '2:05', what: 'Mafia, somehow' },
]
const RINGS = 15
const SLICES = 20

/** How evenings go. Scrolling falls down the hole, and each turn is a bit later. */
export function LongNight() {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const depth = useRef(0)
  const [step, setStep] = useState(0)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    depth.current = value
    setStep(Math.min(NIGHT.length - 1, Math.floor(value * NIGHT.length)))
  })

  useEffect(() => {
    const surface = canvas.current
    const paint = surface?.getContext('2d')
    if (!surface || !paint) return
    let frame = 0
    let shown = 0
    let [width, height] = [0, 0]
    const fit = () => {
      const crisp = Math.min(1.5, window.devicePixelRatio)
      width = surface.clientWidth
      height = surface.clientHeight
      surface.width = width * crisp
      surface.height = height * crisp
      paint.setTransform(crisp, 0, 0, crisp, 0, 0)
    }
    const draw = (time: number) => {
      shown += (depth.current - shown) * 0.09
      const fall = shown * 9 + (calm() ? 0 : time / 9000)
      const phase = fall % 1
      const flip = Math.floor(fall) % 2
      const far = Math.hypot(width, height) * 0.62
      const middle = [width / 2 + Math.sin(fall * 0.7) * width * 0.05, height / 2 + Math.cos(fall * 0.55) * height * 0.05] as const
      paint.fillStyle = '#0c0a0a'
      paint.fillRect(0, 0, width, height)
      const radius = (ring: number) => far * 1.25 * 0.7 ** (ring - phase)
      const turn = (ring: number) => (ring - phase) * 0.16 + fall * 0.12
      for (let ring = 0; ring < RINGS; ring += 1) {
        const [outer, inner] = [radius(ring), radius(ring + 1)]
        const [a, b] = [turn(ring), turn(ring + 1)]
        const dim = Math.min(1, inner / (far * 0.55))
        paint.fillStyle = `rgb(${Math.round(12 + 202 * dim)} ${Math.round(10 + 16 * dim)} ${Math.round(10 + 34 * dim)})`
        paint.beginPath()
        for (let slice = (ring + flip) % 2; slice < SLICES; slice += 2) {
          const [from, to] = [(slice / SLICES) * Math.PI * 2, ((slice + 1) / SLICES) * Math.PI * 2]
          paint.moveTo(middle[0] + Math.cos(from + a) * outer, middle[1] + Math.sin(from + a) * outer)
          paint.arc(middle[0], middle[1], outer, from + a, to + a)
          paint.arc(middle[0], middle[1], inner, to + b, from + b, true)
          paint.closePath()
        }
        paint.fill()
      }
      frame = calm() && Math.abs(depth.current - shown) < 0.001 ? 0 : requestAnimationFrame(draw)
    }
    /* Only while it's on screen. */
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (!entry?.isIntersecting) return
      fit()
      frame = requestAnimationFrame(draw)
    })
    watcher.observe(surface)
    window.addEventListener('resize', fit)
    return () => {
      watcher.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', fit)
    }
  }, [])

  const now = NIGHT[step]!
  return (
    <section ref={section} aria-labelledby="night" className="relative h-[460svh]">
      <div className="@container sticky top-0 h-svh overflow-hidden">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        <h2 id="night" className="sr-only">One thing leads to another</h2>
        <ol className="sr-only">{NIGHT.map((entry) => <li key={entry.at}>{entry.at}, {entry.what}</li>)}</ol>
        <div aria-hidden className="absolute inset-0 grid place-items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={now.at} initial={{ scale: 0.25, opacity: 0, rotate: -5 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 2.4, opacity: 0, transition: { duration: 0.32, ease: 'easeIn' } }} transition={SPRING.card} className="bg-press px-[0.35em] py-[0.18em] text-center text-[clamp(2.4rem,8.4cqw,8.5rem)]">
              <p className="title title-m tabular-nums text-candle">{now.at}</p>
              <p className="title font-black uppercase leading-[0.9]" style={{ fontStretch: '66%' }}>{now.what}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
