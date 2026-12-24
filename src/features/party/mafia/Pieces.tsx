import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { Card } from '@/features/deck/Card'
import { CardBack } from '@/features/deck/CourtCard'
import { cn } from '@/lib/utils'
import { Emblem } from './art'
import { storyDate, useArc } from './arcs'
import { callName } from './helpers'
import { ROLE_TITLE, isFamily, type CaseEvent, type MafiaView, type Role, type Winner } from './types'

/* ── the role card ────────────────────────────────────────────────────── */

/**
 * Your card, from the same deck as everybody's. Face down until you turn it,
 * and at a table it only shows while you hold it, so the person beside you
 * can't read it over your shoulder. Every role is printed on the same stock:
 * a red card would give the Family away from across the room.
 */
export function RoleCard({
  role,
  title,
  line,
  hold = false,
  shown: forced,
  onSeen,
  disabled = false,
  className,
}: {
  role: Role
  title: string
  line: string
  hold?: boolean
  shown?: boolean
  onSeen?: () => Promise<{ ok?: boolean; error?: string }>
  disabled?: boolean
  className?: string
}) {
  const [turned, setTurned] = useState(false)
  const shown = forced ?? turned
  const red = isFamily(role)
  const reported = useRef(false)
  const pending = useRef(false)
  const reveal = (on: boolean) => {
    setTurned(on)
    if (on && onSeen && !reported.current && !pending.current) {
      pending.current = true
      void onSeen().then((reply) => { reported.current = !!reply.ok }).finally(() => { pending.current = false })
    }
  }
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={shown ? `Your role: ${title}` : hold ? 'Hold to see your role' : 'Turn over your card'}
      onClick={hold ? undefined : () => reveal(!turned)}
      onPointerDown={hold ? () => reveal(true) : undefined}
      onPointerUp={hold ? () => setTurned(false) : undefined}
      onPointerLeave={hold ? () => setTurned(false) : undefined}
      onPointerCancel={hold ? () => setTurned(false) : undefined}
      onBlur={hold ? () => setTurned(false) : undefined}
      onKeyDown={hold ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(true) }
      } : undefined}
      onKeyUp={hold ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTurned(false) }
      } : undefined}
      className={cn(
        /* As wide as fits — and never taller than the screen has room for, sideways on a phone included. */
        '@container relative aspect-[5/7] w-[clamp(6rem,calc((100dvh-15rem)*0.7),14rem)] select-none touch-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--noir-brass)] sm:w-[clamp(6rem,calc((100dvh-15rem)*0.7),16rem)]',
        className,
      )}
    >
      {/* A flip that works everywhere: the card narrows to its edge, turns over, and opens again. */}
      <AnimatePresence mode="wait" initial={false}>
        {!shown ? (
          <motion.div
            key="back"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ scaleX: 0 }}
            transition={{ duration: 0.16, ease: 'easeIn' }}
            className="absolute inset-0"
          >
            <span className="lift"><CardBack /></span>
            <span className="absolute inset-x-0 bottom-[11%] mx-auto w-fit rounded-[0.5rem] bg-[var(--noir-paper)] px-[0.7em] py-[0.25em] text-[clamp(0.72rem,6.5cqw,1rem)] font-semibold text-[var(--noir-ink-1)]">{hold ? 'Hold to look' : 'Turn it over'}</span>
          </motion.div>
        ) : (
          <motion.div
            key="face"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ scaleX: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            <Card suit={red ? 'hearts' : 'spades'} rank={ROLE_TITLE[role][0]!} className="h-full items-center justify-center gap-[4cqw] rounded-[7cqw] px-[9cqw] py-[12cqw] [&_.card-corner]:left-[5cqw] [&_.card-corner]:top-[5cqw] [&_.card-corner]:text-[max(0.85rem,11cqw)] [&_.card-corner+.card-corner]:inset-[auto_5cqw_5cqw_auto] [&_.card-corner_svg]:size-[max(0.6rem,7cqw)]">
              <Emblem role={role} className={cn('min-h-0 w-[58%] shrink', line && 'w-[46%]', red ? 'text-[var(--noir-blood)]' : 'text-[var(--noir-ink-1)]')} />
              <span className="font-deco text-center text-[clamp(0.9rem,12cqw,2rem)] leading-none" style={{ color: red ? 'var(--noir-blood)' : 'var(--noir-ink-1)' }}>{title}</span>
              {line && <span className="text-center text-[clamp(0.62rem,5.6cqw,0.95rem)] font-medium leading-snug text-[var(--noir-ink-3)]">{line}</span>}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  )
}

/* ── the morning edition ──────────────────────────────────────────────── */

/** The story's morning paper, spun onto the screen like an old film's front page. */
export function Newspaper({ round, headline, fact, story, photo }: { round: number; headline: string; fact?: string; story: string; photo?: React.ReactNode }) {
  const arc = useArc()
  return (
    <motion.article
      initial={{ rotate: -360, scale: 0.2, opacity: 0 }}
      animate={{ rotate: -2, scale: 1, opacity: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 150, damping: 17 }}
      className="noir-paper mx-auto w-[calc(100%-0.5rem)] max-w-[34rem] rounded-[0.8rem] px-5 py-4 sm:px-7 sm:py-6"
    >
      <header className="border-b-[3px] border-[var(--noir-ink-2)] pb-2 text-center">
        <p className="text-[2rem] font-[900] [font-stretch:72%] leading-none tracking-tight text-[var(--noir-ink-1)] sm:text-[2.6rem]">{arc.paper}</p>
        <div className="mt-2 flex justify-between text-[0.88rem] text-[var(--noir-ink-4)]">
          <span>{storyDate(arc, round)}</span>
          <span>{arc.price}</span>
        </div>
      </header>
      <h2 className="mt-3 text-center text-[1.55rem] font-[900] [font-stretch:72%] uppercase leading-[1.05] text-[var(--noir-ink-1)] sm:text-[2rem]">{headline}</h2>
      {fact && <p className="mt-2 text-center text-[1rem] text-[var(--noir-blood)]">{fact}</p>}
      <div className="mt-3 flex gap-4">
        {photo && <div className="hidden w-28 shrink-0 sm:block">{photo}</div>}
        <p className="text-[1rem] leading-relaxed text-[var(--noir-ink-2)]">
          {story}
        </p>
      </div>
    </motion.article>
  )
}

/* ── the clock ────────────────────────────────────────────────────────── */

/** The time left, the size it is in every other game. The last ten seconds tick. */
export function Clock({ left, paused, onTick }: { left: number; paused: boolean; onTick?: () => void }) {
  const seconds = Math.ceil(left / 1000)
  const last = useRef(seconds)
  useEffect(() => {
    if (seconds !== last.current && seconds <= 10 && seconds > 0 && !paused) onTick?.()
    last.current = seconds
  }, [seconds, paused, onTick])
  const label = seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : `${seconds}`
  return (
    <span key={seconds <= 10 ? seconds : 'steady'} role="timer" aria-label={paused ? 'Paused' : `${seconds} seconds left`} className={cn('font-deco shrink-0 text-[1.9rem] leading-none tabular-nums sm:text-[2.6rem]', seconds <= 10 && !paused && 'hop text-[var(--noir-blood-bright)]', paused && 'opacity-40')}>
      {paused ? 'Paused' : label}
    </span>
  )
}

/* ── subtitles ────────────────────────────────────────────────────────── */

/** The narrator's words, typed out as they are spoken. */
export function Subtitles({ id, text }: { id: string | null; text: string | null }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    setShown(0)
    if (!text) return
    const timer = window.setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), 1000 / 13)
    return () => window.clearInterval(timer)
  }, [id, text])
  return (
    <AnimatePresence mode="wait">
      {text && (
        <motion.p
          key={id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="mx-auto max-w-3xl px-4 text-center text-[1rem] leading-snug text-[var(--noir-paper)] [text-shadow:0_2px_12px_rgba(0,0,0,.9)] sm:text-[1.15rem] sm:leading-relaxed [@media(max-height:520px)]:text-[0.85rem] [@media(max-height:520px)]:leading-snug"
          aria-live="polite"
        >
          {text.slice(0, shown)}
          <span className="opacity-0">{text.slice(shown)}</span>
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/* ── the case file ────────────────────────────────────────────────────── */

const VERDICT: Record<Winner | 'none', { stamp: string; line: string; color: string }> = {
  town: { stamp: 'CASE CLOSED', line: 'The town wins. The Family is finished.', color: 'var(--noir-town)' },
  family: { stamp: 'UNSOLVED', line: 'The Family wins.', color: 'var(--noir-blood)' },
  jester: { stamp: 'A FOOL WINS', line: 'The Jester wins — they wanted the rope all along.', color: 'var(--noir-jester)' },
  none: { stamp: 'ABANDONED', line: 'The case was dropped before it was solved.', color: 'var(--noir-ink-5)' },
}

const WINNER_NAME: Record<Winner, string> = { town: 'the town', family: 'the Family', jester: 'the Jester' }

/** Everything, finally: the roles, the nights, the close calls, the hunches — and the table's own honours. */
export function CaseFile({
  view,
  selfId,
  isHost,
  onPlayAgain,
  onLeave,
  onBluff,
}: {
  view: MafiaView
  selfId: string | undefined
  isHost: boolean
  onPlayAgain: () => void
  onLeave: () => void
  onBluff: (target: string) => void
}) {
  const arc = useArc()
  const v = VERDICT[view.winner ?? 'none']
  const verdictLine = view.winner === 'family' ? `${v.line} ${arc.takeover}` : v.line
  const seat = (id: string | null | undefined) => view.players.find((p) => p.id === id)
  const name = (id: string | null | undefined) => {
    const s = seat(id)
    return s ? callName(s.name) : 'someone'
  }
  const rounds = new Map<number, CaseEvent[]>()
  for (const e of view.history ?? []) rounds.set(e.round, [...(rounds.get(e.round) ?? []), e])
  const playing = !!selfId && view.players.some((p) => p.id === selfId)

  /* The close calls: trials decided by one vote, or a tie. */
  const swings = view.ledger
    .filter((d) => d.accused)
    .map((d) => {
      const guilty = Object.values(d.judgement).filter(Boolean).length
      const innocent = Object.values(d.judgement).length - guilty
      return { d, guilty, innocent, margin: Math.abs(guilty - innocent) }
    })
    .filter((s) => s.margin <= 1)
  const saves = (view.history ?? []).filter((e): e is Extract<CaseEvent, { kind: 'saved' }> => e.kind === 'saved')

  /* Hunches: who the town suspected most at night, and who saw the Family first. */
  const counts = new Map<string, number>()
  for (const s of view.suspicions ?? []) counts.set(s.target, (counts.get(s.target) ?? 0) + 1)
  const topSuspect = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  const firstRight = (view.suspicions ?? []).filter((s) => isFamily(seat(s.target)?.role ?? null)).sort((a, b) => a.round - b.round)[0]
  const changes = new Map<string, Set<string>>()
  for (const s of view.suspicions ?? []) changes.set(s.by, (changes.get(s.by) ?? new Set()).add(s.target))
  const fickle = [...changes.entries()].sort((a, b) => b[1].size - a[1].size)[0]

  const predictions = Object.entries(view.predictions ?? {})
  const sharp = (view.history ?? []).filter((e): e is Extract<CaseEvent, { kind: 'file' }> => e.kind === 'file' && e.family).length

  /* Best bluff, by the table's own vote. */
  const bluffs = new Map<string, number>()
  for (const target of Object.values(view.bluff ?? {})) bluffs.set(target, (bluffs.get(target) ?? 0) + 1)
  const bluffLeader = [...bluffs.entries()].sort((a, b) => b[1] - a[1])[0]
  const myBluff = selfId ? view.bluff?.[selfId] : undefined

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="noir-paper relative mx-auto w-full max-w-[46rem] rounded-[0.8rem] px-5 pb-6 pt-5 sm:px-8">
      <div className="absolute -top-3 left-6 rounded-[0.5rem] bg-[var(--noir-blood)] px-4 py-1 text-[0.95rem] font-semibold text-[var(--noir-on-accent)]">{arc.caseFile}</div>
      <div className="flex flex-col-reverse items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <div>
          <p className="font-deco text-[1.6rem] leading-tight text-[var(--noir-ink-1)] sm:text-[2.2rem]">The {view.round === 1 ? 'one-night' : `${view.round}-night`} affair</p>
          <p className="mt-1 text-[1rem] text-[var(--noir-ink-3)]">{verdictLine}</p>
        </div>
        <span className="noir-stamp shrink-0 rounded-[0.8rem] px-3 py-1.5 text-[1rem] sm:text-[1.2rem]" style={{ color: v.color }}>
          {v.stamp}
        </span>
      </div>

      <Heading>The cast</Heading>
      <ul className="mt-2 grid grid-cols-1 gap-2 min-[440px]:grid-cols-2 sm:grid-cols-3">
        {view.players.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 rounded-[0.8rem] border border-[var(--noir-ink-2)]/20 bg-black/5 px-2.5 py-1.5">
            <span className={cn('truncate text-[0.95rem]', !p.alive && 'line-through decoration-[var(--noir-ink-2)]/50')}>{callName(p.name)}</span>
            <span className="shrink-0 text-[0.88rem]" style={{ color: isFamily(p.role) ? 'var(--noir-blood)' : 'var(--noir-ink-4)' }}>
              {p.role ? ROLE_TITLE[p.role] : '—'}
            </span>
          </li>
        ))}
      </ul>

      <Heading>Night by night</Heading>
      <ol className="mt-2 space-y-2">
        {[...rounds.entries()].map(([round, events]) => (
          <li key={round} className="flex gap-3">
            <span className="font-deco w-8 shrink-0 text-[1.1rem] text-[var(--noir-ink-6)]">{round}</span>
            <p className="text-[0.95rem] leading-relaxed text-[var(--noir-ink-2)]">
              {events
                .map((e) =>
                  e.kind === 'kill'
                    ? `The Family killed ${name(e.victim)}.`
                    : e.kind === 'saved'
                      ? `The Family went for ${name(e.target)} — ${name(e.by)} saved them.`
                      : e.kind === 'quiet'
                        ? 'A quiet night.'
                        : e.kind === 'file'
                          ? `The Inspector looked into ${name(e.target)}: ${e.family ? 'Family' : 'no connection found'}.`
                          : e.kind === 'hanged'
                            ? `The town hanged ${name(e.target)}, ${e.guilty}–${e.innocent}.`
                            : e.kind === 'acquitted'
                              ? `${name(e.target)} stood trial and walked free, ${e.innocent}–${e.guilty}.`
                              : 'Nobody stood trial.',
                )
                .join(' ')}
            </p>
          </li>
        ))}
      </ol>

      {(swings.length > 0 || saves.length > 0 || firstRight || fickle) && (
        <>
          <Heading>Turning points</Heading>
          <ul className="mt-2 space-y-1 text-[0.95rem] leading-relaxed text-[var(--noir-ink-2)]">
            {swings.map(({ d, guilty, innocent }) => (
              <li key={`swing-${d.round}`}>
                · Day {d.round}: {name(d.accused)} {d.outcome === 'hanged' ? `hanged by a single vote (${guilty}–${innocent})` : guilty === innocent ? `walked free on a tie (${guilty}–${innocent})` : `walked free by a single vote (${innocent}–${guilty})`}
                {d.outcome === 'acquitted' && isFamily(seat(d.accused)?.role ?? null) ? ' — and was Family all along.' : '.'}
              </li>
            ))}
            {saves.map((s) => (
              <li key={`save-${s.round}`}>
                · Night {s.round}: {name(s.by)} kept {name(s.target)} alive.
              </li>
            ))}
            {firstRight && (
              <li>
                · {name(firstRight.by)} suspected {name(firstRight.target)} on night {firstRight.round} — the first to see the Family.
              </li>
            )}
            {fickle && fickle[1].size > 1 && (
              <li>
                · {name(fickle[0])} changed their mind the most: {fickle[1].size} different suspects.
              </li>
            )}
          </ul>
        </>
      )}

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        {sharp > 0 && <Honour title="Sharpest eye" who="The Inspector" note={`${sharp} Family file${sharp === 1 ? '' : 's'} opened`} />}
        {topSuspect && seat(topSuspect[0]) && (
          <Honour title="The town’s hunch" who={name(topSuspect[0])} note={isFamily(seat(topSuspect[0])!.role) ? 'and the town was right' : 'and the town was wrong'} />
        )}
        {predictions.length > 0 && (
          <Honour
            title="The ghosts called it"
            who={predictions.filter(([, w]) => w === view.winner).map(([id]) => name(id)).join(', ') || 'Nobody'}
            note={predictions.map(([id, w]) => `${name(id)}: ${WINNER_NAME[w]}`).join(' · ')}
          />
        )}
      </div>

      <Heading>Best bluff · the table votes</Heading>
      {bluffLeader && (
        <p className="font-deco mt-1 text-[1.25rem] text-[var(--noir-ink-1)]">
          {name(bluffLeader[0])} <span className="text-[0.95rem] text-[var(--noir-ink-5)]">· {bluffLeader[1]} vote{bluffLeader[1] === 1 ? '' : 's'}</span>
        </p>
      )}
      {playing ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {view.players
            .filter((p) => p.id !== selfId)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onBluff(p.id)}
                aria-pressed={myBluff === p.id}
                className={cn(
                  'min-h-10 rounded-[0.8rem] border px-3 text-[0.95rem] outline-none focus-visible:ring-2 focus-visible:ring-[var(--noir-ink-2)]',
                  myBluff === p.id ? 'border-[var(--noir-ink-2)] bg-[var(--noir-ink-2)] text-[var(--noir-paper)]' : 'border-[var(--noir-ink-2)]/30 text-[var(--noir-ink-2)] hover:bg-black/5',
                )}
              >
                {callName(p.name)}
                {bluffs.get(p.id) ? ` · ${bluffs.get(p.id)}` : ''}
              </button>
            ))}
        </div>
      ) : (
        !bluffLeader && <p className="mt-1 text-[0.95rem] text-[var(--noir-ink-5)]">The players are voting.</p>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onLeave} className="btn">
          Back to games
        </button>
        {isHost && (
          <button type="button" onClick={onPlayAgain} className="btn btn-main">
            Deal again
          </button>
        )}
      </div>
    </motion.div>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 text-[0.88rem] text-[var(--noir-ink-6)]">{children}</h3>
}

function Honour({ title, who, note }: { title: string; who: string; note: string }) {
  return (
    <div className="rounded-[0.8rem] border border-[var(--noir-ink-2)]/25 bg-black/5 px-3 py-2">
      <p className="text-[0.88rem] text-[var(--noir-ink-6)]">{title}</p>
      <p className="font-deco text-[1.15rem] text-[var(--noir-ink-1)]">{who}</p>
      <p className="text-[0.88rem] text-[var(--noir-ink-4)]">{note}</p>
    </div>
  )
}
