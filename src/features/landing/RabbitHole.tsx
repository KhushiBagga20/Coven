import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { SUIT_ORDER, SUITS, type Suit } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import type { CSSVars } from '@/lib/utils'

type Step = { at: string; what: string; suit: Suit }

/** Four evenings that began sensibly. Everything in them is something a space can do. */
const NIGHTS: Record<Suit, { start: string; steps: Step[] }> = {
  hearts: { start: 'One episode', steps: [
    { at: '8:00', what: 'One episode', suit: 'hearts' },
    { at: '8:50', what: 'Fine, one more', suit: 'hearts' },
    { at: '9:45', what: 'Whose song was that?', suit: 'diamonds' },
    { at: '10:30', what: 'Guess the Song', suit: 'spades' },
    { at: '1:15', what: 'Mafia, somehow', suit: 'spades' },
  ] },
  diamonds: { start: 'One song', steps: [
    { at: '8:00', what: 'One song', suit: 'diamonds' },
    { at: '8:20', what: 'Everyone’s queueing', suit: 'diamonds' },
    { at: '9:30', what: 'Singing along, badly', suit: 'diamonds' },
    { at: '11:00', what: 'Truth or Dare', suit: 'spades' },
    { at: '1:40', what: 'A film nobody finishes', suit: 'hearts' },
  ] },
  clubs: { start: 'Homework', steps: [
    { at: '6:00', what: 'One 25-minute timer', suit: 'clubs' },
    { at: '6:25', what: 'A sensible break', suit: 'clubs' },
    { at: '6:30', what: 'A song for the break', suit: 'diamonds' },
    { at: '7:00', what: 'One Wordle', suit: 'spades' },
    { at: '9:10', what: 'It was not one Wordle', suit: 'spades' },
  ] },
  spades: { start: 'A quick game', steps: [
    { at: '8:00', what: 'One round of Trivia', suit: 'spades' },
    { at: '8:25', what: 'Best of three', suit: 'spades' },
    { at: '9:15', what: 'Pen Fight to settle it', suit: 'spades' },
    { at: '9:50', what: 'A victory song', suit: 'diamonds' },
    { at: '2:05', what: 'Mafia at midnight', suit: 'spades' },
  ] },
}
const SWAY = [0, 12, -9, 14, -4]

/** One thing leads to another. Pick how the night starts, then keep going. */
export function RabbitHole() {
  const { user } = useAuth()
  const [start, setStart] = useState<Suit>('spades')
  const [depth, setDepth] = useState(1)
  const { steps } = NIGHTS[start]
  const done = depth >= steps.length

  return (
    <section aria-labelledby="hole" className="relative isolate overflow-hidden bg-abyss">
      <div className="sheet grid gap-x-12 gap-y-10 py-16 lg:grid-cols-[1fr_1.25fr] lg:py-24">
        <div>
          <h2 id="hole" className="title title-xl max-w-[11ch]"><span className="marked [--mark:var(--color-diamonds)]">One thing leads to another</span></h2>
          <p className="mt-5 max-w-[38ch] text-[1.1rem] text-mist">Pick how the evening starts, then keep going.</p>
          <div role="group" aria-label="How the evening starts" className="mt-7 flex flex-wrap gap-2.5">
            {SUIT_ORDER.map((suit) => (
              <button key={suit} type="button" aria-pressed={start === suit} onClick={() => { setStart(suit); setDepth(1) }} className="choice gap-2">
                <span style={{ color: SUITS[suit].ink }}><Pip suit={suit} className="size-4.5" /></span>{NIGHTS[suit].start}
              </button>
            ))}
          </div>
          {/* The button stays put while the night gets longer, so it can be pressed again and again. */}
          <div className="mt-8 flex min-h-14 flex-wrap items-center gap-4">
            {done ? (
              <>
                <Link to={user ? '/dashboard' : '/?signup'} className="btn btn-main min-h-13 px-6">{user ? 'Go and start one' : 'Start a table'}</Link>
                <button type="button" onClick={() => setDepth(1)} className="btn btn-quiet"><RotateCcw aria-hidden className="size-4.5" /> Rewind</button>
              </>
            ) : (
              <button type="button" onClick={() => setDepth((d) => d + 1)} className="btn btn-main min-h-13 px-6"><ArrowDown aria-hidden className="size-5" /> And then?</button>
            )}
          </div>
        </div>

        <div className="relative pb-40">
          <ol aria-live="polite" className="flex min-h-[31rem] flex-col items-center">
            <AnimatePresence initial={false} mode="popLayout">
              {steps.slice(0, depth).map((step, i) => (
                <motion.li key={`${start}-${step.what}`} initial={{ opacity: 0, scale: 0.7, rotate: -7 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }} className="flex flex-col items-center" style={{ translate: `${SWAY[i]}% 0` }}>
                  {i > 0 && <svg viewBox="0 0 40 44" aria-hidden className="h-11 w-10"><path d={i % 2 ? 'M20 3C4 15 36 28 20 41' : 'M20 3c16 12-16 25 0 38'} fill="none" stroke="var(--color-dusk)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" /></svg>}
                  <span className="keyed flex items-center gap-3.5 rounded-full py-2 pl-2 pr-6 text-press" style={{ '--key': SUITS[step.suit].ink } as CSSVars}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-press" style={{ color: SUITS[step.suit].ink }}><Pip suit={step.suit} className="size-5" /></span>
                    <span className="title text-[1.2rem] sm:text-[1.4rem]">{step.what}</span>
                    <span className="font-semibold tabular-nums opacity-75">{step.at}</span>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          <Hole className="absolute -bottom-28 left-1/2 -z-10 w-[min(36rem,120%)] -translate-x-1/2 lg:-bottom-36" />
        </div>
      </div>
    </section>
  )
}

const RINGS = 7
const TILES = 24
const ring = (k: number) => ({ rx: 296 * 0.76 ** k, ry: 116 * 0.74 ** k, cy: 120 + 11 * k })
const point = (k: number, a: number) => {
  const { rx, ry, cy } = ring(k)
  return `${(300 + Math.cos(a) * rx).toFixed(1)} ${(cy + Math.sin(a) * ry).toFixed(1)}`
}

/** A chessboard with the middle gone. */
function Hole({ className }: { className?: string }) {
  const light: string[] = []
  for (let k = 0; k < RINGS; k += 1) for (let t = k % 2; t < TILES; t += 2) {
    const [a, b] = [(t / TILES) * Math.PI * 2, ((t + 1) / TILES) * Math.PI * 2]
    light.push(`M${point(k, a)}L${point(k, b)}L${point(k + 1, b)}L${point(k + 1, a)}Z`)
  }
  const end = ring(RINGS)
  return (
    <svg viewBox="0 0 600 240" aria-hidden className={className}>
      <defs><radialGradient id="hole-dark" cx="50%" cy="56%" r="50%"><stop offset="0.1" stopColor="var(--color-press)" /><stop offset="0.85" stopColor="var(--color-press)" stopOpacity="0" /></radialGradient></defs>
      <ellipse cx="300" cy={ring(0).cy} rx={ring(0).rx} ry={ring(0).ry} fill="var(--color-spades)" />
      <path d={light.join('')} fill="var(--color-bone)" />
      <ellipse cx="300" cy={ring(0).cy} rx={ring(0).rx} ry={ring(0).ry} fill="url(#hole-dark)" />
      <ellipse cx="300" cy={end.cy} rx={end.rx} ry={end.ry} fill="var(--color-press)" />
    </svg>
  )
}
