import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { CardOf, FaceOf } from '@/features/people/Face'
import { BackToGames, EndGame } from '@/features/party/chrome'
import { ripple } from '@/features/play/Board'
import { Poster } from '@/features/play/Poster'
import { Tilt } from '@/features/play/Tilt'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** What every game table shares: where we are, the clock, the scores, the end. */

type Person = { id: string; name: string }

/**
 * The line across the top of every game: the way out, which round, what's
 * happening, how long is left, and the way to end it.
 */
export function Head({ where, at, of, children, clock }: { where: ReactNode; /** Rounds finished, of how many. */ at?: number; of?: number; children?: ReactNode; clock?: ReactNode }) {
  return (
    <div className="sheet grid min-h-18 max-w-none shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2 md:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] md:gap-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <BackToGames />
        <div className="min-w-0"><p className="truncate font-semibold tabular-nums">{where}</p>{!!of && of > 1 && <Trail at={at ?? 0} of={of} />}</div>
      </div>
      <div className="min-w-0 text-center">{children}</div>
      <div className="flex items-center justify-end gap-3 sm:gap-5">{clock}<EndGame /></div>
    </div>
  )
}

/** How far through, as squares crossed on the board. */
function Trail({ at, of }: { at: number; of: number }) {
  if (of > 20) return <span aria-hidden className="mt-1.5 block h-1.5 w-28 overflow-hidden rounded-[2px] bg-line"><span className="block h-full origin-left bg-hearts transition-transform duration-500" style={{ transform: `scaleX(${at / of})` }} /></span>
  return <span aria-hidden className="mt-1.5 flex max-sm:hidden">{Array.from({ length: of }, (_, i) => <span key={i} className={cn('size-2 transition-colors duration-500', i < at ? 'bg-hearts' : i % 2 ? 'bg-elevated' : 'bg-line')} />)}</span>
}

/** Seconds left, as a number you can read from across the room. Red for the last five. */
export function Seconds({ left, active = true, className }: { left: number; active?: boolean; className?: string }) {
  const seconds = Math.ceil(left / 1000)
  return (
    <span role="timer" aria-label={active ? `${seconds} seconds left` : 'Waiting'} className={cn('title min-w-[2ch] text-right text-[2.6rem] tabular-nums transition-colors', active && seconds <= 5 && 'text-signal-bright', !active && 'opacity-25', className)}>{active ? seconds : '0'}</span>
  )
}

/** Everyone's score, best first. */
export function Scores({ players, scores, selfId, gains, done, note, className }: { players: Person[]; scores: Record<string, number>; selfId?: string; gains?: Record<string, number>; /** Who has answered this round. */ done?: string[]; note?: (id: string) => ReactNode; className?: string }) {
  const ranked = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
  return (
    <ol className={className} aria-label="Scores">
      {ranked.map((person) => (
        <motion.li layout="position" key={person.id} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="flex items-center gap-3 border-b border-line py-2.5">
          <span className="relative"><FaceOf id={person.id} className="size-10" />{done?.includes(person.id) && <span aria-label="has answered" className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-void bg-chalk" />}</span>
          <span className="min-w-0 flex-1"><span className={cn('block truncate', person.id === selfId && 'font-semibold')}>{person.id === selfId ? 'You' : person.name}</span>{note?.(person.id)}</span>
          {!!gains?.[person.id] && <span className="font-semibold text-good">+{gains[person.id]}</span>}
          <span className="title text-[1.45rem] tabular-nums">{scores[person.id] ?? 0}</span>
        </motion.li>
      ))}
    </ol>
  )
}

/**
 * The end. Everybody's card goes back on the table in the order they finished,
 * and whoever won is standing up.
 */
export function Results({ title, line, players, scores, selfId, winner, note, children, onAgain, onLeave }: { title: string; line?: ReactNode; players: Person[]; scores?: Record<string, number>; selfId?: string; winner?: string | null; note?: (id: string) => ReactNode; children?: ReactNode; onAgain?: () => void; onLeave: () => void }) {
  const ranked = [...players].sort((a, b) => Number(b.id === winner) - Number(a.id === winner) || (scores?.[b.id] ?? 0) - (scores?.[a.id] ?? 0))
  const width = players.length > 6 ? 'w-[clamp(4.6rem,10cqw,7rem)]' : 'w-[clamp(5.6rem,14cqw,min(11rem,20svh))]'
  useEffect(() => { if (winner) ripple(window.innerWidth / 2, window.innerHeight * 0.55, 12) }, [winner])
  return (
    <div data-lenis-prevent className="fade-end h-full overflow-y-auto">
      <div className="sheet @container flex min-h-full max-w-none flex-col items-center justify-center gap-9 py-10 text-center">
        <header className="w-full"><Poster as="h2" text={title} most={8} />{line && <p className="mx-auto mt-4 max-w-[46ch] text-[1.12rem] text-mist">{line}</p>}</header>
        <ol aria-label="How everybody did" className="flex flex-wrap items-end justify-center gap-x-4 gap-y-7 pt-5 sm:gap-x-6">
          {ranked.map((person, i) => {
            const won = person.id === winner
            return (
              <motion.li key={person.id} className={width} initial={{ opacity: 0, y: 160, rotate: 20 }} animate={{ opacity: 1, y: won ? -18 : 0, rotate: won ? 0 : (i - (ranked.length - 1) / 2) * 1.8, scale: won ? 1.08 : 1 }} transition={{ ...SPRING.card, delay: 0.12 + i * 0.09 }}>
                <Tilt><span className={cn('lift', !won && winner && 'brightness-75')}><CardOf id={person.id} /></span></Tilt>
                <p className="title title-s mt-3.5 truncate">{person.id === selfId ? 'You' : person.name}</p>
                {scores && <p className="title text-[1.7rem] tabular-nums">{scores[person.id] ?? 0}</p>}
                {note?.(person.id)}
              </motion.li>
            )
          })}
        </ol>
        <div className="flex flex-wrap justify-center gap-3">
          {onAgain && <button type="button" onClick={onAgain} className="btn btn-main btn-big">Play again</button>}
          <button type="button" onClick={onLeave} className={cn('btn btn-big', !onAgain && 'btn-main')}>Back to the games</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Reactions, drifting up over the table as they arrive. */
export function Floaters({ reactions }: { reactions: { id: number; by: string; emoji: string }[] }) {
  const seen = useRef<Set<number> | null>(null)
  const [flying, setFlying] = useState<{ id: number; emoji: string; by: string; x: number }[]>([])
  useEffect(() => {
    /* The ones already there when the table opened are history, not news. */
    if (!seen.current) {
      seen.current = new Set(reactions.map((r) => r.id))
      return
    }
    const known = seen.current
    const fresh = reactions.filter((r) => !known.has(r.id))
    if (fresh.length === 0) return
    fresh.forEach((r) => known.add(r.id))
    setFlying((f) => [...f, ...fresh.map((r) => ({ ...r, x: 12 + ((r.id * 41) % 76) }))].slice(-16))
  }, [reactions])
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <AnimatePresence>
        {flying.map((f) => (
          <motion.span key={f.id} className="absolute bottom-4 flex flex-col items-center gap-1" style={{ left: `${f.x}%` }} initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 1, 1, 0], y: -240 }} transition={{ duration: 2.3, ease: 'easeOut' }} onAnimationComplete={() => setFlying((all) => all.filter((x) => x.id !== f.id))}>
            <span className="text-[2rem] leading-none">{f.emoji}</span>
            <span className="rounded-[0.4rem] bg-chalk px-2 text-[0.85rem] font-semibold text-void">{f.by}</span>
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}

export function Reactions({ emoji, onReact, disabled }: { emoji: readonly string[]; onReact: (emoji: string) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap" role="group" aria-label="React">
      {emoji.map((e) => <button key={e} type="button" disabled={disabled} onClick={() => onReact(e)} aria-label={`React ${e}`} className="grid size-11 place-items-center rounded-full text-[1.4rem] transition-transform hover:scale-115 hover:bg-elevated active:scale-90 disabled:opacity-40">{e}</button>)}
    </div>
  )
}
