import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { calm, SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { ripple } from './Board'
import { Go } from './Curtain'
import { Poster } from './Poster'

export type HandItem = {
  id: string
  title: string
  line: ReactNode
  card: ReactNode
  /** What the button says when this card is up. */
  action: string
  /** Where it goes, or what it does. */
  to?: string
  onPick?: () => void
}

/**
 * A hand of cards, and whichever one you're looking at.
 *
 * Spaces, open spaces and games all choose this way: run along the hand, one
 * comes up, its name fills the screen, and there is one button. Arrow keys
 * work, and so does throwing the card up the table.
 */
export function HandScreen({ label, items, start = 0, corner, note, chooser }: { label: string; items: HandItem[]; start?: number; corner?: ReactNode; note?: ReactNode; /** A button that picks for you, from the first so many cards. */ chooser?: { label: string; among: number } }) {
  const [at, setAt] = useState(start)
  const chosen = Math.min(at, items.length - 1)
  const stage = useRef<HTMLUListElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const thrown = useRef(false)

  useLayoutEffect(() => {
    const node = stage.current
    if (!node) return
    const measure = () => setBox({ width: node.clientWidth, height: node.clientHeight })
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [])

  const narrow = box.width > 0 && box.width < 700
  const wide = narrow ? Math.min(box.width * 0.6, (box.height * 0.8 * 5) / 7) : Math.min(310, (box.height * 0.88 * 5) / 7)
  const tall = (wide * 7) / 5
  const count = items.length
  /* Close enough to fit; past a dozen or so the hand slides along instead of squeezing further. */
  const gap = count > 1 ? Math.max(narrow ? wide * 0.78 : 58, Math.min(wide * 0.74, (box.width * 0.92 - wide) / (count - 1))) : 0
  const spare = Math.max(0, gap * (count - 1) + wide - box.width * 0.94) / 2
  const middle = (count - 1) / 2
  const slide = narrow ? -(chosen - middle) * gap : spare ? -((chosen - middle) / Math.max(1, middle)) * spare : 0

  const look = (next: number, quiet = false) => {
    const to = Math.max(0, Math.min(count - 1, next))
    if (to === chosen) return
    setAt(to)
    const edge = stage.current?.getBoundingClientRect()
    if (edge && !quiet) ripple(edge.left + edge.width / 2 + (to - middle) * gap + (narrow ? 0 : slide), edge.top + 40, 2)
  }
  const pick = (item: HandItem) => (item.onPick ? item.onPick() : stage.current?.querySelector<HTMLElement>(`[data-card="${CSS.escape(item.id)}"]`)?.click())

  /* Run a finger along the hand, slowing down, and pick the one it stops at. */
  const [choosing, setChoosing] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])
  const choose = (among: number) => {
    setChoosing(true)
    let [wait, last] = [0, chosen]
    for (let step = 0; step < 12; step += 1) {
      const next = among > 1 ? (last + 1 + Math.floor(Math.random() * (among - 1))) % among : 0
      last = next
      timers.current.push(window.setTimeout(() => { setAt(next); ripple(window.innerWidth / 2, window.innerHeight * 0.7, 2) }, wait))
      wait += 70 + step * step * 3
    }
    timers.current.push(window.setTimeout(() => { setChoosing(false); pick(items[last]!) }, wait + 450))
  }

  /* The arrows move along the hand from anywhere on the page that isn't already using them. */
  const keys = useRef({ look, chosen })
  keys.current = { look, chosen }
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      const target = event.target as HTMLElement | null
      if (!step || event.metaKey || event.altKey || event.ctrlKey || target?.closest('input, textarea, select, [role="menu"], [role="dialog"], [role="radiogroup"]')) return
      event.preventDefault()
      keys.current.look(keys.current.chosen + step)
      const cards = stage.current?.querySelectorAll<HTMLElement>('[data-card]')
      if (target?.closest('[data-card]')) cards?.[keys.current.chosen + step]?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [])

  const swipe = useSwipe(narrow, (way) => look(chosen + way))
  const item = items[chosen]
  if (!item) return null

  return (
    <section aria-label={label} className="@container relative -mb-(--tabs) flex h-svh min-h-[32rem] flex-col overflow-hidden max-md:touch-pan-y" {...swipe}>
      <h1 className="sr-only">{label}</h1>
      {corner && <div className="absolute right-4 top-4 z-60 sm:right-7 sm:top-6">{corner}</div>}

      <div className="sheet pointer-events-none relative z-60 flex max-w-none flex-col items-center pt-22 text-center sm:pt-[clamp(4.5rem,11svh,7.5rem)]">
        <div className="flex h-[clamp(3.4rem,17cqw,9rem)] w-full items-end justify-center overflow-hidden pb-1">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div key={item.id} initial={{ y: '70%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-45%', opacity: 0, transition: { duration: 0.12 } }} transition={SPRING.key}>
              <Poster as="h2" text={item.title} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex min-h-13 max-w-[62ch] items-start justify-center text-pretty text-[1.08rem] text-mist">{item.line}</div>
        <div className="pointer-events-auto mt-4 flex flex-wrap justify-center gap-3">
          {item.to
            ? <Go to={item.to} className="btn btn-main btn-big">{item.action}</Go>
            : <button type="button" onClick={item.onPick} disabled={choosing} className="btn btn-main btn-big">{item.action}</button>}
          {chooser && chooser.among > 1 && <button type="button" onClick={() => choose(chooser.among)} disabled={choosing} className="btn btn-big">{chooser.label}</button>}
        </div>
        {note && <p className="pointer-events-auto mt-4">{note}</p>}
      </div>

      <ul
        ref={stage}
        className="relative mt-auto h-[calc(44svh+var(--tabs)*0.6)] w-full shrink-0"
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse' || narrow || event.buttons || !gap || choosing) return
          const edge = event.currentTarget.getBoundingClientRect()
          look(Math.round((event.clientX - edge.left - edge.width / 2 - (spare ? slide : 0)) / gap + middle))
        }}
      >
        {box.width > 0 && items.map((entry, i) => {
          const off = i - chosen
          const lean = middle ? (i - middle) / Math.max(middle, 3) : 0
          const push = narrow ? 0 : Math.sign(off) * Math.max(0, wide * 0.3 - (Math.abs(off) - 1) * wide * 0.1) * (gap < wide * 0.6 ? 1 : 0.25)
          const up = off === 0
          const x = (i - middle) * gap + push + slide - wide / 2
          const y = narrow ? (up ? 0 : tall * 0.09) : up ? 0 : tall * 0.13 + lean * lean * tall * 0.16
          const face = <motion.span className="block" animate={{ filter: up ? 'brightness(1)' : 'brightness(0.72)' }} transition={{ duration: 0.2 }}><span className="lift">{entry.card}</span></motion.span>
          const press = {
            'data-card': entry.id,
            draggable: false,
            className: 'block rounded-[8%/5.7%] outline-offset-6',
            onFocus: () => look(i),
            onClick: (event: React.MouseEvent) => {
              /* A card that isn't up yet comes up first, and letting go of a drag isn't a press. */
              if (thrown.current || (!up && event.detail > 0)) { event.preventDefault(); thrown.current = false; look(i); return }
              if (!entry.to) entry.onPick?.()
            },
          }
          return (
            <motion.li key={entry.id} className="absolute left-1/2 top-3" style={{ width: wide, zIndex: up ? 50 : 40 - Math.abs(off), transformOrigin: '50% 100%' }} initial={calm() ? false : { x: -wide / 2, y: box.height, rotate: 0 }} animate={{ x, y, rotate: narrow ? off * 4 : up ? 0 : lean * 11 }} transition={{ ...SPRING.card, delay: 0 }}>
              <motion.div
                drag={up}
                dragSnapToOrigin
                dragElastic={0.9}
                dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
                whileDrag={{ scale: 1.04, rotate: -3 }}
                onDragStart={() => { thrown.current = true }}
                onDragEnd={(_event, { offset, velocity }) => {
                  window.setTimeout(() => { thrown.current = false }, 60)
                  if (offset.y < -110 || (offset.y < -50 && velocity.y < -700)) window.setTimeout(() => pick(entry), 70)
                  else if (narrow && Math.abs(offset.x) > 40) look(chosen - Math.sign(offset.x))
                }}
                className={cn(up && 'cursor-grab active:cursor-grabbing')}
              >
                {entry.to ? <Go to={entry.to} aria-label={`${entry.title}. ${entry.action}`} {...press}>{face}</Go> : <button type="button" aria-label={`${entry.title}. ${entry.action}`} {...press} className={cn(press.className, 'w-full text-left')}>{face}</button>}
              </motion.div>
            </motion.li>
          )
        })}
      </ul>
    </section>
  )
}

/** Sideways swipes anywhere on the screen, for a phone. */
function useSwipe(on: boolean, turn: (way: number) => void) {
  const from = useRef<{ x: number; y: number } | null>(null)
  return !on ? {} : {
    onTouchStart: (event: React.TouchEvent) => { const touch = event.touches[0]!; from.current = (event.target as HTMLElement).closest('[data-card]') ? null : { x: touch.clientX, y: touch.clientY } },
    onTouchEnd: (event: React.TouchEvent) => {
      const [start, end] = [from.current, event.changedTouches[0]!]
      if (start && Math.abs(end.clientX - start.x) > 45 && Math.abs(end.clientX - start.x) > Math.abs(end.clientY - start.y)) turn(end.clientX < start.x ? 1 : -1)
      from.current = null
    },
  }
}
