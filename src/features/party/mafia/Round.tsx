import { useEffect, useRef, type ReactNode } from 'react'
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

/**
 * The one place that says what's going on: a question or a fact, a line that
 * explains it, and the button that answers it. A phone keeps the button by
 * the thumb instead (`ActionBar`).
 */
export function Say({ title, line, action, status, clock }: { title: string; line?: ReactNode; action?: ReactNode; status?: ReactNode; /** On a phone, the header hasn't the room for it. */ clock?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-8">
      <div className="min-w-0 flex-1" aria-live="polite">
        <div className="flex items-start justify-between gap-4">
          <motion.h2 key={title} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.page} className="title title-l min-w-0 pb-1">{title}</motion.h2>
          {/* Outside the live region's business: it would be read out every second. */}
          {clock && <div aria-hidden className="shrink-0 sm:hidden">{clock}</div>}
        </div>
        {line && <p className="mt-1.5 max-w-[54ch] text-[1.05rem] leading-snug text-mist sm:text-[1.12rem]">{line}</p>}
      </div>
      {(action || status) && (
        <div className="flex shrink-0 flex-col items-end gap-2 max-lg:hidden">
          {action}
          {status && <p className="text-dusk">{status}</p>}
        </div>
      )}
    </header>
  )
}

export function ActionBar({ action, status }: { action?: ReactNode; status?: ReactNode }) {
  if (!action && !status) return null
  return (
    <div className="sheet relative z-10 flex min-h-14 shrink-0 items-center justify-between gap-4 border-t border-line bg-void py-2.5 lg:hidden">
      {status && <p className="min-w-0 text-[0.97rem] leading-snug text-mist">{status}</p>}
      {action && <div className={status ? 'shrink-0' : 'flex-1 [&>button]:w-full'}>{action}</div>}
    </div>
  )
}
