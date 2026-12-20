import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { FaceOf } from '@/features/avatar/known'
import { BackToGames, EndGame } from '@/features/party/chrome'
import { cn } from '@/lib/utils'

/** What every game table shares: where we are, the clock, the scores, the end. */

type Person = { id: string; name: string }

/** The line across the top: which round, what's happening, how long is left. */
export function Head({ where, share, children }: { where: ReactNode; /** How far through, 0 to 1. */ share?: number; children?: ReactNode }) {
  return (
    <div className="shrink-0">
      <div className="sheet flex min-h-16 items-center gap-3 py-2 sm:gap-5">
        <BackToGames />
        <p className="shrink-0 font-semibold tabular-nums">{where}</p>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-4">{children}</div>
        <EndGame />
      </div>
      <div aria-hidden className="h-[1.5px] bg-line">{share !== undefined && <div className="h-full origin-left bg-chalk transition-transform duration-500" style={{ transform: `scaleX(${share})` }} />}</div>
    </div>
  )
}

/** Seconds left, as a number you can read from across the room. Red for the last five. */
export function Seconds({ left, active = true, className }: { left: number; active?: boolean; className?: string }) {
  const seconds = Math.ceil(left / 1000)
  return (
    <span role="timer" aria-label={active ? `${seconds} seconds left` : 'Waiting'} className={cn('title min-w-[2ch] text-right text-[2.4rem] tabular-nums', active && seconds <= 5 && 'text-signal-bright', !active && 'opacity-25', className)}>{active ? seconds : '0'}</span>
  )
}

/** Everyone's score, best first. */
export function Scores({ players, scores, selfId, gains, done, note, className }: { players: Person[]; scores: Record<string, number>; selfId?: string; gains?: Record<string, number>; /** Who has answered this round. */ done?: string[]; note?: (id: string) => ReactNode; className?: string }) {
  const ranked = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
  return (
    <ol className={className} aria-label="Scores">
      {ranked.map((person) => (
        <motion.li layout="position" key={person.id} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="flex items-center gap-3 border-b border-line py-2.5">
          <span className="relative"><FaceOf id={person.id} className="size-10" />{done?.includes(person.id) && <span aria-label="has answered" className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-void bg-emerald-500" />}</span>
          <span className="min-w-0 flex-1"><span className={cn('block truncate', person.id === selfId && 'font-semibold')}>{person.id === selfId ? 'You' : person.name}</span>{note?.(person.id)}</span>
          {!!gains?.[person.id] && <span className="font-semibold text-emerald-500">+{gains[person.id]}</span>}
          <span className="title text-[1.45rem] tabular-nums">{scores[person.id] ?? 0}</span>
        </motion.li>
      ))}
    </ol>
  )
}

/** The end: who won, in type as large as it deserves, then everybody else. */
export function Results({ title, line, players, scores, selfId, winner, note, children, onAgain, onLeave }: { title: string; line?: ReactNode; players: Person[]; scores?: Record<string, number>; selfId?: string; winner?: string | null; note?: (id: string) => ReactNode; children?: ReactNode; onAgain?: () => void; onLeave: () => void }) {
  return (
    <div data-lenis-prevent className="h-full overflow-y-auto">
      <div className="sheet grid min-h-full max-w-6xl content-center gap-x-16 gap-y-10 py-10 md:grid-cols-2">
        <div className="flex flex-col items-start justify-center">
          {winner && <FaceOf id={winner} className="mb-7 size-28 sm:size-40" />}
          <h2 className="title title-xl">{title}</h2>
          {line && <p className="mt-5 max-w-[40ch] text-[1.15rem] text-mist">{line}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {onAgain && <button type="button" onClick={onAgain} className="btn btn-blue">Play again</button>}
            <button type="button" onClick={onLeave} className="btn">Back to the games</button>
          </div>
        </div>
        <div className="self-center">{scores && <Scores players={players} scores={scores} selfId={selfId} note={note} className="rule" />}{children}</div>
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
            <span className="rounded-full bg-chalk px-2 text-[0.85rem] font-semibold text-void">{f.by}</span>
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
