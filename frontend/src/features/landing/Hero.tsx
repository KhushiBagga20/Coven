import { useEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue } from 'framer-motion'

import { GAMES } from '@/components/coven/games'
import { useAuth } from '@/features/auth/AuthContext'
import { CourtCard } from '@/features/deck/CourtCard'
import { PieceIcon } from '@/features/deck/pieces'
import { Board, ripple, squareFor } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'
import { calm } from '@/lib/motion'
import type { CSSVars } from '@/lib/utils'

const HAND = [GAMES[2]!, GAMES[1]!, GAMES[0]!, GAMES[5]!, GAMES[7]!]

/** The front door: the name, the board, and somebody already moving on it. */
export function Hero() {
  const { user } = useAuth()
  const section = useRef<HTMLElement>(null)
  return (
    <section ref={section} className="relative isolate flex h-svh min-h-[36rem] flex-col overflow-hidden">
      <Board />
      <Kinetic text="COVEN" />
      <Knight board={section} />
      <div className="sheet pointer-events-none relative z-20 mt-auto grid max-w-none items-end gap-x-8 gap-y-5 pb-8 lg:grid-cols-[1fr_minmax(0,34vw)_1fr] lg:pb-10">
        <p data-copy className="max-w-[19rem] text-[1.2rem] font-medium leading-snug max-lg:order-1 max-lg:mx-auto max-lg:text-center">A private table for you and your friends. Watch, listen, play and study, all in the same room.</p>
        <div aria-hidden className="pointer-events-auto relative h-[26svh] max-lg:order-3 lg:h-[34svh]">
          <div className="fan absolute inset-x-0 bottom-[calc(var(--card)*-0.8)] h-[50svh] [--card:min(42vw,16rem,31svh)] [--n:5] [--spread:10deg] lg:[--card:min(17vw,31svh)]">{HAND.map((game, i) => <span key={game.id} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={game.court} /></span></span>)}</div>
        </div>
        <div className="flex gap-2.5 max-lg:order-2 max-lg:justify-center lg:justify-end">
          <Go to={user ? '/dashboard' : '/?signup'} className="btn btn-main btn-big pointer-events-auto">{user ? 'Go to your table' : 'Start a table'}</Go>
        </div>
      </div>
    </section>
  )
}

/** How wide the letters stand when nobody's near: 0 is as narrow as the font goes, 1 as wide. */
const REST = 0.2

/** The name, set in one variable font: letters near the pointer stretch, and the rest make room. */
function Kinetic({ text }: { text: string }) {
  const line = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const node = line.current
    if (!node || calm()) return
    const letters = [...node.children] as HTMLElement[]
    const now = letters.map(() => REST)
    let aim = letters.map(() => REST)
    let frame = 0
    const draw = () => {
      let moving = false
      letters.forEach((letter, i) => {
        now[i]! += (aim[i]! - now[i]!) * 0.12
        if (Math.abs(aim[i]! - now[i]!) > 0.002) moving = true
        letter.style.fontVariationSettings = `"wdth" ${(62 + now[i]! * 63).toFixed(1)}, "wght" ${Math.round(900 - (1 - now[i]!) * 160)}`
      })
      frame = moving ? requestAnimationFrame(draw) : 0
    }
    const go = () => { if (!frame) frame = requestAnimationFrame(draw) }
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || window.scrollY > window.innerHeight) return
      const box = node.getBoundingClientRect()
      const at = ((event.clientX - box.left) / box.width) * letters.length - 0.5
      const near = event.clientY < box.bottom + 80
      const pull = letters.map((_letter, i) => (near ? Math.exp(-((i - at) ** 2) / 0.9) : REST))
      /* The stretch is shared out, so the line as a whole stays the same length. */
      const extra = (pull.reduce((sum, value) => sum + value, 0) - REST * letters.length) / letters.length
      aim = pull.map((value) => Math.max(0, Math.min(1, value - extra)))
      go()
    }
    const rest = () => { aim = letters.map(() => REST); go() }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', rest)
    go()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', rest)
    }
  }, [])
  return (
    <h1 ref={line} aria-label="Coven" className="title relative z-10 mt-[clamp(4.6rem,9svh,6.5rem)] flex w-full select-none justify-center whitespace-nowrap text-[min(34.4vw,66svh)] font-black leading-[0.76] tracking-[-0.02em]" style={{ fontStretch: 'normal' }}>
      {[...text].map((letter, i) => <motion.span key={i} aria-hidden className="block" initial={calm() ? false : { y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 20, delay: 0.08 + i * 0.05 }}>{letter}</motion.span>)}
    </h1>
  )
}

const MOVES = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const
type Square = [column: number, row: number]

/** The fewest knight's moves from one square to another, staying on the board. */
function route([fromX, fromY]: Square, [toX, toY]: Square, columns: number, rows: number): Square[] {
  const came = new Map<string, Square | null>([[`${fromX},${fromY}`, null]])
  const queue: Square[] = [[fromX, fromY]]
  while (queue.length) {
    const here = queue.shift()!
    if (here[0] === toX && here[1] === toY) {
      const path: Square[] = []
      for (let step: Square | null = here; step; step = came.get(`${step[0]},${step[1]}`) ?? null) path.unshift(step)
      return path.slice(1)
    }
    for (const [dx, dy] of MOVES) {
      const next: Square = [here[0] + dx, here[1] + dy]
      if (next[0] < 0 || next[1] < 0 || next[0] >= columns || next[1] >= rows || came.has(`${next[0]},${next[1]}`)) continue
      came.set(`${next[0]},${next[1]}`, here)
      queue.push(next)
    }
  }
  return []
}

/** A knight that will go to any square you press, but only the way a knight can. */
function Knight({ board }: { board: React.RefObject<HTMLElement | null> }) {
  const [square, setSquare] = useState(0)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const hop = useMotionValue(1)
  const at = useRef<Square>([1, 5])
  const travel = useRef<(to?: Square) => void>(() => {})

  useEffect(() => {
    const node = board.current
    if (!node) return
    const still = calm()
    let size = 78
    let [columns, rows] = [1, 1]
    let busy = false
    let played = false
    let gone = false
    /* Left alone it keeps to the bare squares, between the name and the words. Pressed, it goes anywhere. */
    let [first, last] = [1, 1]
    /* Where the words and the button are, in squares, so it never sits down on them by itself. */
    let words: { left: number; right: number; top: number; bottom: number }[] = []
    const bare = ([column, row]: Square) => words.every((box) => column + 1 <= box.left || column >= box.right || row + 1 <= box.top || row >= box.bottom)
    const place = () => { x.set(at.current[0] * size); y.set(at.current[1] * size) }
    const fit = () => {
      size = squareFor(node.clientWidth)
      columns = Math.round(node.clientWidth / size)
      rows = Math.max(3, Math.floor(node.clientHeight / size))
      const { top, left } = node.getBoundingClientRect()
      words = [...node.querySelectorAll('[data-copy], .btn')].map((item) => {
        const box = item.getBoundingClientRect()
        return { left: (box.left - left) / size, right: (box.right - left) / size, top: (box.top - top) / size, bottom: (box.bottom - top) / size }
      })
      const edge = (selector: string, side: 'top' | 'bottom') => ((node.querySelector(selector)?.getBoundingClientRect()[side] ?? top) - top) / size
      first = Math.min(rows - 2, Math.ceil(edge('h1', 'bottom')))
      last = Math.max(first + 1, Math.floor(edge('[data-copy]', 'top')) - 1)
      if (!played && !busy) {
        const from = Math.min(at.current[0], columns - 1)
        const free = Array.from({ length: columns }, (_, column) => column).filter((column) => bare([column, first])).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))
        at.current = [free[0] ?? from, first]
      }
      at.current = [Math.min(at.current[0], columns - 1), Math.min(at.current[1], rows - 1)]
      setSquare(size)
      if (!busy) place()
    }
    fit()
    const watcher = new ResizeObserver(fit)
    watcher.observe(node)

    travel.current = async (to) => {
      if (busy) return
      const open = MOVES.map(([dx, dy]): Square => [at.current[0] + dx, at.current[1] + dy]).filter(([column, row]) => column >= 0 && column < columns && row >= first && row <= last && bare([column, row]))
      const path = to ? route(at.current, to, columns, rows) : [open[Math.floor(Math.random() * open.length)]!].filter(Boolean)
      if (path.length === 0) return
      busy = true
      for (const step of path) {
        if (gone) return
        at.current = step
        if (still) { place(); continue }
        void animate(hop, [1, 1.45, 1], { duration: 0.26, ease: 'easeInOut' })
        void animate(x, step[0] * size, { duration: 0.24, ease: 'easeInOut' })
        await animate(y, step[1] * size, { duration: 0.24, ease: 'easeInOut' })
        const edge = node.getBoundingClientRect()
        ripple(edge.left + (step[0] + 0.5) * size, edge.top + (step[1] + 0.5) * size, 2.4)
      }
      busy = false
    }
    const press = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest('a, button')) return
      played = true
      const edge = node.getBoundingClientRect()
      void travel.current([Math.min(columns - 1, Math.floor((event.clientX - edge.left) / size)), Math.min(rows - 1, Math.floor((event.clientY - edge.top) / size))])
    }
    node.addEventListener('click', press)
    /* It fidgets until you've played with it once, so you can tell it's alive. */
    const fidget = still ? 0 : window.setInterval(() => { if (!played && !document.hidden && window.scrollY < 200) void travel.current() }, 3600)
    return () => {
      gone = true
      watcher.disconnect()
      node.removeEventListener('click', press)
      window.clearInterval(fidget)
    }
  }, [board, hop, x, y])

  return (
    <motion.button type="button" aria-label="Move the knight" title="Press any square. It’ll find a way" onClick={() => void travel.current()} className="group absolute left-0 top-0 z-30 grid place-items-center bg-hearts text-bone" style={{ x, y, width: square, height: square, opacity: square ? 1 : 0 }}>
      <motion.span style={{ scale: hop }} className="block size-full p-[11%] drop-shadow-[0_0.35rem_0.3rem_rgb(0_0_0/0.45)]"><PieceIcon piece="knight" className="size-full" /></motion.span>
      {MOVES.map(([dx, dy]) => <span key={`${dx}${dy}`} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[22%] -translate-1/2 rounded-full bg-hearts opacity-0 transition-opacity duration-200 group-hover:opacity-100" style={{ marginLeft: dx * square, marginTop: dy * square }} />)}
    </motion.button>
  )
}
