import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

import type { Character } from '@/lib/characters'
import { CardBack } from '@/features/deck/CourtCard'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { Emblem, Skyline } from './art'
import { useArc, type ArcLook } from './arcs'
import { ROLE_GUIDE, rolesInPlay } from './guide'
import { callName, sayRange, showRange } from './helpers'
import { Portrait } from './Seat'
import { ROLE_TITLE, isFamily, type MafiaView, type Role, type StoryKey } from './types'


/* ── the opening story ────────────────────────────────────────────────── */

/** What each page of the story is called. */
export const storyTitle = (page: StoryKey, arc: ArcLook) => ({ city: arc.heading, cast: 'Who’s at the table', family: 'The Family', town: 'The town', days: 'How it goes' })[page]

/** The words of the page, typed out at about the pace they are read aloud. */
export function Typed({ id, text }: { id: string; text: string }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    setShown(0)
    if (!text) return
    const timer = window.setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), 1000 / 20)
    return () => window.clearInterval(timer)
  }, [id, text])
  /* Too slow for you? Tap it and the whole page is there. */
  return <span onClick={() => setShown(text.length)} className="cursor-default">{text.slice(0, shown)}<span className="opacity-0">{text.slice(shown)}</span></span>
}

/**
 * Before the cards: the city, the people at the table, the Family among them,
 * what the town can do, and how a round goes. Each page is a picture under
 * the words, read aloud, so the first night makes sense before it starts.
 */
export function StoryPicture({ page, view, selfId, character }: { page: StoryKey; view: MafiaView; selfId: string | undefined; character: (id: string) => Character | undefined }) {
  const n = view.players.length
  const cards = rolesInPlay(n, view.options)
  const arc = useArc()
  if (page === 'city') {
    return (
      <div className="relative aspect-[16/11] max-h-[46vh] w-full overflow-hidden rounded-[1.1rem] bg-[linear-gradient(180deg,var(--noir-sky-1)_20%,var(--noir-sky-2))] noir-frame sm:aspect-[16/7]">
        <div className="noir-rain" data-on="true" aria-hidden />
        <div className="absolute right-[12%] top-[12%] size-16 rounded-full bg-[var(--noir-moon-disc)] shadow-[0_0_60px_20px_var(--noir-moon-glow)] sm:size-24" aria-hidden />
        <Skyline arc={arc.id} className="absolute inset-x-0 bottom-0 h-[62%] w-full text-[var(--noir-skyline)]" />
        <motion.p initial={{ opacity: 0, rotate: 6, y: 20 }} animate={{ opacity: 1, rotate: -3, y: 0 }} transition={{ delay: 1.2, ...SPRING.toss }} className="title title-s absolute left-5 top-6 max-w-[60%] rounded-[0.6rem] bg-bone px-3.5 py-2.5 text-press shadow-[0_6px_18px_-6px_#000] sm:left-8 sm:top-9 sm:max-w-[24rem]">{arc.clipping}</motion.p>
      </div>
    )
  }
  if (page === 'cast') {
    return (
      <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {view.players.map((p, i) => (
          <motion.li key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }} className="flex items-center gap-3.5 border-b border-line py-2.5">
            <Portrait name={p.name} character={character(p.id)} className="size-11 shrink-0 rounded-[0.75rem] sm:size-13" />
            <span className="min-w-0">
              <span className="title title-s block truncate">{p.id === selfId ? 'You' : callName(p.name)}</span>
              <span className="mt-0.5 block truncate text-mist">{p.cover}</span>
            </span>
          </motion.li>
        ))}
      </ul>
    )
  }
  if (page === 'family') {
    return (
      <div className="flex flex-col items-start gap-8 pt-2">
        {/* As many as there might be: the ones there might not be are only faint. */}
        <div className="flex gap-4 sm:gap-6">
          {Array.from({ length: cards.family[1] }, (_, i) => (
            <motion.div key={i} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + i * 0.2, ...SPRING.toss }} className={i >= cards.family[0] ? 'opacity-35' : undefined}>
              <Emblem role="mafia" className="size-20 text-signal-bright [--cut:var(--color-void)] sm:size-28" />
            </motion.div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {view.players.map((p, i) => <motion.div key={p.id} initial={{ opacity: 0, y: 30, rotate: 12 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.1 + i * 0.05, ...SPRING.card }} className="w-12 sm:w-20"><CardBack /></motion.div>)}
        </div>
      </div>
    )
  }
  if (page === 'town') {
    const tiles: { role: Role; count?: [number, number]; note: string }[] = [
      ...(cards.doctors[1] ? [{ role: 'doctor' as Role, count: cards.doctors, note: 'Protects one person a night' }] : []),
      ...(cards.inspectors[1] ? [{ role: 'detective' as Role, count: cards.inspectors, note: cards.inspectors[1] > 1 ? 'They share what they find' : 'Checks one person a night' }] : []),
      { role: 'villager' as Role, note: 'No power, but a vote' },
      ...(cards.godfather ? [{ role: 'godfather' as Role, note: 'Runs the Family, and looks innocent' }] : []),
      ...(cards.jester ? [{ role: 'jester' as Role, note: 'Wins only if voted out' }] : []),
    ]
    return (
      <ul className="flex flex-wrap gap-3 sm:gap-4">
        {tiles.map((t, i) => (
          <motion.li key={t.role} initial={{ opacity: 0, rotateY: 90 }} animate={{ opacity: 1, rotateY: 0 }} transition={{ delay: 0.15 + i * 0.25 }} className="flex w-[calc(50%-0.375rem)] flex-col rounded-[1.1rem] bg-bone p-4 text-press shadow-[0_1rem_1.8rem_-0.8rem_#000] sm:w-48 sm:p-5">
            <Emblem role={t.role} className={cn('size-14 sm:size-20', isFamily(t.role) ? 'text-hearts' : 'text-press')} />
            <span className="title title-s mt-4">{ROLE_TITLE[t.role]}{t.count && t.count[1] > 1 ? ` ×${showRange(t.count)}` : ''}</span>
            <span className="mt-1 leading-snug text-[#63554f]">{t.note}</span>
          </motion.li>
        ))}
      </ul>
    )
  }
  return <div className="max-w-2xl"><RoundFlow /></div>
}

const STEPS: [title: string, note: string][] = [
  ['Night', 'The Family kill someone. The Doctor protects, the Inspector checks.'],
  ['Morning', 'The paper says who died.'],
  ['Talk', 'Ask questions. Somebody is lying.'],
  ['Vote', 'Name who should stand trial.'],
  ['Trial', 'They defend themselves, then it’s guilty or innocent.'],
]

/** One round, start to finish, and how it ends. */
export function RoundFlow() {
  return (
    <div>
      <ol>
        {STEPS.map(([title, note], i) => (
          <motion.li key={title} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.12 }} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-3 border-b border-line py-3">
            <span className="title title-s">{title}</span>
            <span className="leading-snug text-mist">{note}</span>
          </motion.li>
        ))}
      </ol>
      <p className="mt-4 leading-snug text-mist"><span className="font-semibold text-chalk">The town wins</span> when everyone in the Family is voted out. <span className="font-semibold text-signal-bright">The Family wins</span> when they equal the town in number.</p>
    </div>
  )
}

/** A role in three lines: what it does, how it wins, and a tip. */
export function RoleFacts({ role, className }: { role: Role; className?: string }) {
  const guide = ROLE_GUIDE[role]
  const facts: [string, string][] = [['At night', guide.night], ['You win', guide.win], ['A tip', guide.tip]]
  return (
    <dl className={className}>
      {facts.map(([term, text]) => (
        <div key={term} className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-3 border-b border-line py-3 last:border-0">
          <dt className="text-dusk">{term}</dt>
          <dd className="leading-snug">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

export function HowToPlay({ view }: { view: MafiaView }) {
  const cards = rolesInPlay(view.players.length, view.options)
  const roles: Role[] = [
    'villager',
    ...(cards.doctors[1] ? ['doctor' as Role] : []),
    ...(cards.inspectors[1] ? ['detective' as Role] : []),
    'mafia',
    ...(cards.godfather ? ['godfather' as Role] : []),
    ...(cards.jester ? ['jester' as Role] : []),
  ]
  return (
    <>
      <p className="leading-relaxed">
        {sayRange(cards.family)} of the {view.players.length} people here {cards.family[1] === 1 ? 'is' : 'are'} secretly in the Family, who kill someone every night. Everyone else is the town. Find the Family and vote them out before they take over.
      </p>
      <h3 className="title title-s mt-7">Every round</h3>
      <div className="mt-1"><RoundFlow /></div>
      <h3 className="title title-s mt-8">The cards in this game</h3>
      <ul className="mt-1">
        {roles.map((role) => (
          <li key={role} className="flex gap-4 border-b border-line py-3.5 last:border-0">
            <Emblem role={role} className={cn('mt-0.5 size-9 shrink-0 [--cut:var(--color-deep)]', isFamily(role) ? 'text-signal-bright' : 'text-bone')} />
            <div>
              <p className="font-semibold">{ROLE_TITLE[role]}</p>
              <p className="leading-snug text-mist">{ROLE_GUIDE[role].night}</p>
            </div>
          </li>
        ))}
      </ul>
      {view.players.some((p) => p.bot) && (
        <>
          <h3 className="title title-s mt-8">The AI players</h3>
          <p className="mt-2 leading-snug text-mist">They only know what a person in their seat would. Say someone’s name in table talk and they’ll answer. They remember how everyone voted, and they vote when you’re ready to.</p>
        </>
      )}
    </>
  )
}
