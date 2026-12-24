import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

import { Poster } from '@/features/play/Poster'
import type { Character } from '@/lib/characters'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { useArc } from './arcs'
import { callName } from './helpers'
import { Portrait } from './Seat'
import { ROLE_TITLE, isFamily, type CaseEvent, type MafiaView, type SeatView, type Winner } from './types'

const TITLE: Record<Winner, string> = { town: 'The town wins', family: 'The Family wins', jester: 'The Jester wins' }
const WINNER_NAME: Record<Winner, string> = { town: 'the town', family: 'the Family', jester: 'the Jester' }

/** The end: who won, who everybody really was, and how it happened. */
export function CaseFile({ view, selfId, character, isHost, onPlayAgain, onLeave, onBluff }: {
  view: MafiaView
  selfId: string | undefined
  character: (id: string) => Character | undefined
  isHost: boolean
  onPlayAgain: () => void
  onLeave: () => void
  onBluff: (target: string) => void
}) {
  const arc = useArc()
  const seat = (id: string | null | undefined) => view.players.find((p) => p.id === id)
  const name = (id: string | null | undefined) => (id === selfId ? 'you' : seat(id) ? callName(seat(id)!.name) : 'someone')
  const Name = (id: string | null | undefined) => (id === selfId ? 'You' : name(id))
  const side = (p: SeatView): Winner => (isFamily(p.role) ? 'family' : p.role === 'jester' ? 'jester' : 'town')
  const cast = [...view.players].sort((a, b) => Number(side(b) === view.winner) - Number(side(a) === view.winner))
  const playing = !!selfId && view.players.some((p) => p.id === selfId)
  const line = view.winner === 'family' ? arc.takeover : view.winner === 'jester' ? 'Being voted out was the plan all along.' : view.winner === 'town' ? 'Everyone in the Family is out.' : 'The game ended before anybody won.'

  const rounds = new Map<number, CaseEvent[]>()
  for (const e of view.history ?? []) rounds.set(e.round, [...(rounds.get(e.round) ?? []), e])

  /* The close calls: trials decided by one vote, or a tie. */
  const swings = view.ledger.flatMap((d) => {
    if (!d.accused) return []
    const guilty = Object.values(d.judgement).filter(Boolean).length
    const innocent = Object.values(d.judgement).length - guilty
    if (Math.abs(guilty - innocent) > 1) return []
    const how = d.outcome === 'hanged' ? 'went out by a single vote' : guilty === innocent ? 'walked free on a tie' : 'walked free by a single vote'
    return [`On day ${d.round}, ${name(d.accused)} ${how}${d.outcome === 'acquitted' && isFamily(seat(d.accused)?.role ?? null) ? ', and was in the Family all along' : ''}.`]
  })

  /* Hunches: who the town suspected most at night, and who saw the Family first. */
  const suspicions = view.suspicions ?? []
  const counts = new Map<string, number>()
  for (const s of suspicions) counts.set(s.target, (counts.get(s.target) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  const first = suspicions.filter((s) => isFamily(seat(s.target)?.role ?? null)).sort((a, b) => a.round - b.round)[0]
  const right = Object.entries(view.predictions ?? {}).filter(([, w]) => w === view.winner).map(([id]) => name(id))
  const moments = [
    ...swings,
    ...(first ? [`${Name(first.by)} suspected ${name(first.target)} on night ${first.round}, the first to see the Family.`] : []),
    ...(top && seat(top[0]) ? [`The most suspected was ${name(top[0])}, and the town was ${isFamily(seat(top[0])!.role) ? 'right' : 'wrong'}.`] : []),
    ...(view.winner && Object.keys(view.predictions ?? {}).length ? [`${right.length ? `${right.join(' and ')} called it from the grave` : 'Nobody who was out guessed it'}: ${WINNER_NAME[view.winner]}.`] : []),
  ].map((text) => text[0]!.toUpperCase() + text.slice(1))

  /* Best bluff, by the table's own vote. */
  const bluffs = new Map<string, number>()
  for (const target of Object.values(view.bluff ?? {})) bluffs.set(target, (bluffs.get(target) ?? 0) + 1)
  const mine = selfId ? view.bluff?.[selfId] : undefined

  const tell = (e: CaseEvent) => {
    switch (e.kind) {
      case 'kill': return `The Family killed ${name(e.victim)}.`
      case 'saved': return `The Family came for ${name(e.target)}, and ${name(e.by)} saved ${e.by === e.target ? (e.by === selfId ? 'yourself' : 'themselves') : e.target === selfId ? 'you' : 'them'}.`
      case 'quiet': return 'Nobody died.'
      case 'file': return `The Inspector checked ${name(e.target)}: ${e.family ? 'in the Family' : 'looks innocent'}.`
      case 'hanged': return `The town voted ${name(e.target)} out, ${e.guilty} to ${e.innocent}.`
      case 'acquitted': return `${Name(e.target)} stood trial and walked free, ${e.innocent} to ${e.guilty}.`
      default: return 'Nobody stood trial.'
    }
  }

  return (
    <div className="@container mx-auto flex w-full max-w-[72rem] flex-col items-center gap-9 pb-6 pt-4 sm:pt-8">
      <header className="w-full text-center">
        <Poster as="h2" text={view.winner ? TITLE[view.winner] : 'Case dropped'} most={8} className={view.winner === 'family' ? 'text-hearts' : undefined} />
        <p className="mx-auto mt-4 max-w-[46ch] text-[1.12rem] text-mist">{line}</p>
      </header>

      <ol aria-label="Who everybody was" className={cn('flex flex-wrap justify-center gap-x-3 gap-y-5 sm:gap-x-4', cast.length === 4 && 'max-sm:max-w-60')}>
        {cast.map((p, i) => (
          <motion.li key={p.id} initial={{ opacity: 0, y: 80, rotate: 10 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ ...SPRING.card, delay: 0.1 + i * 0.07 }} className={cn('w-[6.2rem] rounded-[1rem] bg-bone p-1.5 text-press shadow-[0_1rem_1.8rem_-0.8rem_#000] sm:w-[8.4rem]', view.winner && side(p) !== view.winner && 'brightness-60')}>
            <Portrait name={p.name} character={character(p.id)} className="aspect-square w-full rounded-[0.7rem]" />
            <p className="title title-s truncate px-1 pt-2 max-sm:text-[1rem]">{p.id === selfId ? 'You' : callName(p.name)}</p>
            <p className={cn('truncate px-1 pb-1 pt-0.5 text-[0.88rem] sm:text-[0.95rem]', isFamily(p.role) ? 'font-semibold text-hearts' : 'text-[#63554f]')}>{p.role ? ROLE_TITLE[p.role] : ''}</p>
          </motion.li>
        ))}
      </ol>

      <div className="flex flex-wrap justify-center gap-3">
        {isHost && <button type="button" onClick={onPlayAgain} className="btn btn-main btn-big">Deal again</button>}
        <button type="button" onClick={onLeave} className={cn('btn btn-big', !isHost && 'btn-main')}>Back to the games</button>
      </div>

      <div className="grid w-full gap-x-14 gap-y-9 pt-4 lg:grid-cols-2">
        {rounds.size > 0 && (
          <Part title="How it happened">
            <ol>
              {[...rounds.entries()].map(([round, events]) => (
                <li key={round} className="grid grid-cols-[4.2rem_minmax(0,1fr)] gap-3 border-b border-line py-3">
                  <span className="font-semibold">Round {round}</span>
                  <span className="leading-snug text-mist">{events.map(tell).map((t) => t[0]!.toUpperCase() + t.slice(1)).join(' ')}</span>
                </li>
              ))}
            </ol>
          </Part>
        )}
        <div className="flex flex-col gap-9">
          {moments.length > 0 && <Part title="Worth knowing"><ul>{moments.map((text) => <li key={text} className="border-b border-line py-3 leading-snug text-mist">{text}</li>)}</ul></Part>}
          {(playing || bluffs.size > 0) && (
            <Part title="Who bluffed best?">
              <div className="mt-3 flex flex-wrap gap-2">
                {view.players.filter((p) => p.id !== selfId).map((p) => (
                  <button key={p.id} type="button" disabled={!playing} onClick={() => onBluff(p.id)} aria-pressed={mine === p.id} className="choice gap-2">
                    {callName(p.name)}{!!bluffs.get(p.id) && <span className="tabular-nums opacity-70">{bluffs.get(p.id)}</span>}
                  </button>
                ))}
              </div>
            </Part>
          )}
        </div>
      </div>
    </div>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3 className="title title-m">{title}</h3>{children}</section>
}
