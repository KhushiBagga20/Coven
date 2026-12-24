import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import type { MafiaView } from './types'

/** Where we are and what to do about it: the round, the clock, and the headline. */

const STEPS = ['Night', 'Morning', 'Talk', 'Vote', 'Trial'] as const

/** Which part of the round this is, or -1 before the first one. */
export function stepOf(view: MafiaView) {
  switch (view.phase) {
    case 'night': return 0
    case 'dawn': return 1
    case 'day': return view.round === 0 ? -1 : 2
    case 'vote': return 3
    case 'defence': case 'judgement': case 'verdict': return 4
    case 'hush': return view.after === 'dawn' ? 1 : 4
    default: return -1
  }
}

/** The five parts of a round, in order. On a phone, five squares. */
export function RoundTrack({ at, small = false }: { at: number; small?: boolean }) {
  if (small) return <span aria-hidden className="mt-1.5 flex sm:hidden">{STEPS.map((step, i) => <span key={step} className={cn('size-2 transition-colors duration-500', i === at ? 'bg-hearts' : i < at ? 'bg-mist' : i % 2 ? 'bg-elevated' : 'bg-line')} />)}</span>
  return (
    <ol aria-label="This round" className="flex items-center gap-1 max-lg:hidden">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === at ? 'step' : undefined} className={cn('relative px-3 py-1.5 font-semibold transition-colors duration-300', i === at ? 'text-press' : i < at ? 'text-mist' : 'text-dusk')}>
          {i === at && <motion.span layoutId="mafia-step" transition={SPRING.card} className="absolute inset-0 rounded-[0.6rem] bg-bone" />}
          <span className="relative">{step}</span>
        </li>
      ))}
    </ol>
  )
}

/** The time left, where every game keeps it. The last ten seconds tick. */
export function Clock({ left, onTick }: { left: number; onTick?: () => void }) {
  const seconds = Math.ceil(left / 1000)
  const last = useRef(seconds)
  useEffect(() => {
    if (seconds !== last.current && seconds <= 10 && seconds > 0) onTick?.()
    last.current = seconds
  }, [seconds, onTick])
  return (
    <span key={seconds <= 10 ? seconds : 'steady'} role="timer" aria-label={`${seconds} seconds left`} className={cn('title shrink-0 text-right text-[2.3rem] tabular-nums sm:text-[2.6rem]', seconds <= 10 && 'hop text-signal-bright')}>
      {seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : seconds}
    </span>
  )
}
