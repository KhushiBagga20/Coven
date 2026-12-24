import { useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { Shuffle } from 'lucide-react'

import { GAMES } from '@/components/coven/games'
import { CourtCard } from '@/features/deck/CourtCard'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { SPRING } from '@/lib/motion'

/* Where each card lands: how far across, how far down, how crooked. */
const LAND = [[43, 32, -4], [2, 26, -14], [25, 34, 9], [58, 2, 7], [80, 34, -8], [70, 54, 15], [13, 60, -6], [48, 62, 5], [37, -4, -9], [88, 8, 12]] as const

/** All ten games, dropped on the table. Pick one up and throw it. */
export function Pile() {
  const table = useRef<HTMLDivElement>(null)
  const [order, setOrder] = useState(GAMES.map((game) => game.id))
  const [deal, setDeal] = useState(0)
  const loose = useMediaQuery('(min-width: 768px) and (hover: hover)')
  const top = GAMES.find((game) => game.id === order.at(-1))!
  /* The table is watched, not the cards: they start above it, where nothing would ever see them. */
  const seen = useInView(table, { once: true, amount: 0.25 })
  const lift = (id: string) => setOrder((now) => (now.at(-1) === id ? now : [...now.filter((entry) => entry !== id), id as typeof now[number]]))

  if (!loose) {
    return (
      <section aria-label="Games" className="overflow-hidden py-20">
        <div className="sheet"><h2 className="title title-xl">Ten games in the deck</h2></div>
        <ul tabIndex={0} aria-label="Games" className="scrollbar-none mt-9 flex snap-x gap-5 overflow-x-auto px-5 pb-8">
          {GAMES.map((game) => <li key={game.id} className="w-[58vw] max-w-60 shrink-0 snap-center"><span className="lift"><CourtCard court={game.court} /></span><h3 className="title title-m mt-4">{game.title}</h3><p className="mt-1 text-mist">{game.label}</p></li>)}
        </ul>
      </section>
    )
  }
  return (
    <section aria-label="Games" className="relative isolate h-[max(50rem,112svh)] overflow-hidden">
      <div ref={table} className="absolute inset-0">
        {GAMES.map((game, i) => {
          const [across, down, turn] = LAND[i]!
          return (
            <motion.div
              key={`${game.id}${deal}`}
              drag
              dragConstraints={table}
              dragElastic={0.35}
              dragTransition={{ power: 0.35, timeConstant: 260, bounceStiffness: 320, bounceDamping: 22 }}
              onPointerDown={() => lift(game.id)}
              initial={{ y: '-120svh', rotate: turn * 5, opacity: 0 }}
              animate={seen ? { y: 0, rotate: turn, opacity: 1 } : undefined}
              whileHover={{ scale: 1.04 }}
              whileDrag={{ scale: 1.1, rotate: turn / 3 }}
              transition={{ ...SPRING.toss, stiffness: 120, delay: i * 0.05 }}
              className="absolute w-[clamp(9rem,14.5vw,14.5rem)] cursor-grab active:cursor-grabbing"
              style={{ left: `${across * 0.86 + 1}%`, top: `${down * 0.62 + 24}%`, zIndex: order.indexOf(game.id) + 1 }}
            >
              <span className="lift"><CourtCard court={game.court} title={game.title} /></span>
            </motion.div>
          )
        })}
      </div>
      <div className="sheet pointer-events-none absolute inset-x-0 top-[5%] z-20 flex max-w-none items-start justify-between gap-8">
        <h2 className="title title-xl max-w-[9ch]">Ten games in the deck</h2>
        <div className="max-w-xs pt-1 text-right">
          <p className="title title-m">{top.title}</p>
          <p className="mt-1.5 text-pretty text-mist">{top.line}</p>
          <button type="button" onClick={() => { setDeal((n) => n + 1); setOrder((now) => [...now].sort(() => Math.random() - 0.5)) }} className="btn pointer-events-auto mt-4"><Shuffle aria-hidden className="size-5" /> Deal again</button>
        </div>
      </div>
      <ul className="sr-only">{GAMES.map((game) => <li key={game.id}>{game.title}: {game.line} {game.label}.</li>)}</ul>
    </section>
  )
}
