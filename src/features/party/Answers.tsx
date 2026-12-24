import { useState, useEffect, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Check, X } from 'lucide-react'

import { Card } from '@/features/deck/Card'
import { CardBack } from '@/features/deck/CourtCard'
import { FaceOf } from '@/features/deck/Face'
import type { Suit } from '@/features/deck/inks'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

const SUITS: Suit[] = ['hearts', 'spades', 'diamonds', 'clubs']
const RANKS = ['A', '2', '3', '4']

export type Answer = {
  text: string
  /** Yours. */
  picked: boolean
  /** Undefined until the answer is out. */
  right?: boolean
  /** Taken out of play by a power. */
  out?: boolean
  /** Who else went for it, once it's out. */
  pickers?: { id: string; name: string }[]
  /** Said instead of the text, for anyone who can't see the card. */
  label?: string
}

/**
 * Four answers, dealt as four cards.
 *
 * Pick one and it comes up out of the hand. When the answer is out, the cards
 * nobody needs any more turn face down and the right one stands up. Every game
 * that asks a question asks it this way.
 */
export function Answers({ hand, answers, locked, onPick, mine }: { /** Changes with the question, so each one is dealt afresh. */ hand: string | number; answers: Answer[]; locked: boolean; onPick: (index: number) => void; /** Written on your own card while you wait. */ mine?: string }) {
  const wide = useWide()
  const out = answers.some((answer) => answer.right !== undefined)
  return (
    <div role="group" aria-label="Answers" className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4 lg:pt-3">
      {answers.map((answer, i) => {
        const wrong = answer.right === false && answer.picked
        const down = answer.out || (answer.right === false && !answer.picked)
        const up = answer.right || (answer.picked && !out)
        const suit = SUITS[i % 4]!
        return (
          <motion.button
            key={`${hand}-${i}`}
            type="button"
            disabled={locked || answer.out}
            onClick={() => onPick(i)}
            aria-pressed={answer.picked}
            aria-label={answer.label ?? answer.text}
            initial={{ opacity: 0, y: 60, rotate: 0 }}
            animate={{ opacity: 1, y: wide ? (up ? -14 : Math.abs(i - 1.5) * 7) : 0, rotate: wide && !up ? (i - 1.5) * 1.8 : 0 }}
            whileHover={locked || answer.out ? undefined : { y: wide ? -16 : -3, rotate: 0 }}
            whileTap={locked || answer.out ? undefined : { scale: 0.96 }}
            transition={{ ...SPRING.card, delay: out ? 0 : i * 0.05 }}
            className="relative block rounded-[1.1rem] text-left outline-offset-4 [perspective:60rem]"
          >
            <motion.span className="block [transform-style:preserve-3d]" animate={{ rotateY: down ? 180 : 0 }} transition={SPRING.page}>
              <Card suit={suit} rank={RANKS[i] ?? String(i + 1)} className={cn('min-h-20 justify-center px-14 py-4 [backface-visibility:hidden] lg:h-[clamp(11rem,34svh,19rem)] lg:px-5 lg:py-14', answer.right && 'outline-4 outline-offset-3 outline-good', answer.picked && !out && 'outline-4 outline-offset-3 outline-chalk', wrong && 'opacity-45')}>
                <span className={cn('title text-pretty text-center [overflow-wrap:anywhere]', answer.text.length > 34 ? 'text-[1.15rem] leading-[1.12]' : answer.text.length > 16 ? 'text-[1.3rem] leading-[1.08] xl:text-[1.5rem]' : 'text-[1.5rem] xl:text-[1.9rem]')}>{answer.text}</span>
                {mine && answer.picked && !out && <span className="mt-1.5 block text-center text-[0.95rem] font-medium opacity-80">{mine}</span>}
              </Card>
              <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[1.1rem] border-[0.4rem] border-bone bg-bone opacity-60 [backface-visibility:hidden] [transform:rotateY(180deg)]"><CardBack fill /></span>
            </motion.span>
            {(answer.right || wrong) && <motion.span aria-hidden initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRING.toss} className={cn('absolute -right-2 -top-2.5 grid size-10 place-items-center rounded-full text-press shadow-[0_0.4rem_1rem_-0.2rem_#000]', answer.right ? 'bg-good' : 'bg-bone')}>{answer.right ? <Check className="size-6" strokeWidth={3} /> : <X className="size-6" strokeWidth={3} />}</motion.span>}
            {!!answer.pickers?.length && <span className="absolute inset-x-0 -bottom-3 z-1 flex justify-center -space-x-2" aria-label={`Picked by ${answer.pickers.map((one) => one.name).join(', ')}`}>{answer.pickers.slice(0, 5).map((one) => <FaceOf key={one.id} id={one.id} className="size-9 [filter:drop-shadow(0_2px_4px_rgb(0_0_0/0.6))]" />)}</span>}
          </motion.button>
        )
      })}
    </div>
  )
}

/** The question, over the hand it's asking about. */
export function Question({ above, children }: { above: ReactNode; children: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-[1.08rem] text-mist">{above}</p>
      <h2 className={cn('title mt-2 max-w-[22ch] text-balance leading-[1]', children.length > 90 ? 'max-w-[34ch] text-[clamp(1.5rem,2.6vw,2.3rem)]' : 'text-[clamp(1.8rem,3.9vw,3.5rem)]')}>{children}</h2>
    </div>
  )
}

const query = '(min-width: 1024px)'
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setWide(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return wide
}
