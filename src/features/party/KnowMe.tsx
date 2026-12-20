import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'

import { FaceOf } from '@/features/avatar/known'
import { Lobby, Option } from '@/features/party/Lobby'
import { Segmented } from '@/features/party/Segmented'
import { Head, Results, Scores, Seconds } from '@/features/party/Table'
import { remaining, type PartyState } from '@/features/party/useParty'
import { cn } from '@/lib/utils'

/**
 * How well do you know me, on screen. The person in the hot seat picks the
 * truth about themselves; everyone else picks what they think it is; then the
 * answer fills in and everyone's guess is shown on the option they chose.
 */

type Person = { id: string; name: string }

export type KnowMeView = {
  players: Person[]
  scores: Record<string, number>
  turn: number
  turns: number
  subject: number
  phase: 'answer' | 'reveal' | 'over'
  question: { q: string; options: [string, string, string, string] }
  truth: number | null
  guesses: Record<string, number>
  answered: string[]
  deadline: number | null
  answerSeconds: number
  reads: Record<string, Record<string, [number, number]>>
}

export function KnowMeSetup({ players, error, onStart }: { players: Person[]; error: string | null; onStart: (options: { perPerson: number; answerSeconds: number }) => void }) {
  const [perPerson, setPerPerson] = useState(5)
  const [seconds, setSeconds] = useState(30)
  const people = players.length
  return (
    <Lobby game="knowme" lead="Take turns in the hot seat. You answer about yourself, in secret, and everyone else guesses what you picked." players={players} error={error} ready={people >= 2} label={people < 2 ? 'Needs one more person' : `Start with ${people} players`} onStart={() => onStart({ perPerson, answerSeconds: seconds })}>
      <Option label="Questions each"><Segmented label="Questions each" values={[3, 5, 8]} value={perPerson} onChange={setPerPerson} /></Option>
      <Option label="Seconds to answer"><Segmented label="Seconds to answer" values={[20, 30, 45]} value={seconds} onChange={setSeconds} /></Option>
    </Lobby>
  )
}

export function KnowMeTable({
  party,
  selfId,
  error,
  act,
  onLeaveTable,
}: {
  party: PartyState<KnowMeView>
  selfId: string | undefined
  error: string | null
  act: (action: string, payload?: Record<string, unknown>) => void
  onLeaveTable: () => void
}) {
  const view = party.view
  const subject = view.players[view.subject]!
  const hotSeat = subject.id === selfId
  const mine = hotSeat ? view.truth : selfId !== undefined ? view.guesses[selfId] : undefined
  const revealed = view.phase === 'reveal'
  const [left, setLeft] = useState(() => remaining(party, view.deadline))
  useEffect(() => {
    const tick = () => setLeft(remaining(party, view.deadline))
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [party, view.deadline])
  if (view.phase === 'over') {
    const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? ''
    let best: { g: string; s: string; right: number; asked: number } | null = null
    for (const [g, row] of Object.entries(view.reads)) {
      for (const [s, [right, asked]] of Object.entries(row)) {
        if (asked >= 2 && (!best || right / asked > best.right / best.asked)) best = { g, s, right, asked }
      }
    }
    const top = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))[0]
    return (
      <Results
        title={best ? `${best.g === selfId ? 'You know' : `${name(best.g)} knows`} ${best.s === selfId ? 'you' : name(best.s)} best` : `${top?.id === selfId ? 'You' : top?.name} came first`}
        line={best ? `${best.right} of ${best.asked} right.` : undefined}
        winner={best?.g ?? top?.id}
        players={view.players}
        scores={view.scores}
        selfId={selfId}
        onLeave={onLeaveTable}
      />
    )
  }

  const prompt = hotSeat ? (revealed ? 'Here’s how well they know you.' : 'You’re in the hot seat. Be honest, they’re guessing.') : revealed ? `${subject.name}’s answer:` : `What will ${subject.name} pick?`
  return (
    <div className="flex h-full flex-col">
      <Head where={`Question ${view.turn + 1} of ${view.turns}`} share={(view.turn + (revealed ? 1 : 0)) / view.turns}>
        <span className="flex items-center gap-4">
          {!revealed && <span className="hidden text-mist sm:inline">{view.answered.length} of {view.players.length} answered</span>}
          <Seconds left={left} active={!revealed} />
        </span>
      </Head>
      <div className="sheet grid min-h-0 flex-1 gap-x-12 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_17rem]" data-lenis-prevent>
        <motion.div key={view.turn} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="my-auto py-6">
          <div className="flex items-center gap-5 sm:gap-8">
            <FaceOf id={subject.id} name={subject.name} className="size-20 sm:size-36" />
            <div className="min-w-0">
              <p role="status" aria-live="polite" className="text-[1.1rem] text-mist">{prompt}</p>
              <h2 className="title mt-2 text-[clamp(1.75rem,3.8vw,3.3rem)] leading-[1.05]">{view.question.q}</h2>
            </div>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {view.question.options.map((option, i) => {
              const truth = revealed && view.truth === i
              const picked = mine === i
              const guessers = revealed ? view.players.filter((p) => p.id !== subject.id && view.guesses[p.id] === i) : []
              return (
                <button
                  key={`${view.turn}-${i}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => act('answer', { option: i })}
                  aria-pressed={picked}
                  className={cn('flex min-h-20 items-center gap-4 rounded-[1.1rem] border-[1.5px] px-5 py-4 text-left text-[1.15rem] font-semibold leading-tight transition-colors', truth ? 'border-ultra bg-ultra text-card' : picked ? 'border-chalk bg-chalk text-void' : 'border-chalk bg-deep enabled:hover:bg-elevated', revealed && !truth && 'opacity-45')}
                >
                  <span className="min-w-0 flex-1">{option}</span>
                  {truth && <><Check aria-hidden className="size-6" strokeWidth={3} /><span className="sr-only">the true answer</span></>}
                  {picked && !revealed && <span className="font-medium opacity-80">{hotSeat ? 'Your answer' : 'Your guess'}</span>}
                  {guessers.length > 0 && <span className="flex -space-x-2" aria-label={`Guessed by ${guessers.map((g) => g.name).join(', ')}`}>{guessers.map((g) => <FaceOf key={g.id} id={g.id} className="size-9" />)}</span>}
                </button>
              )
            })}
          </div>
          <p role="status" className="title title-s mt-6 min-h-8">{revealed ? verdict(view, selfId, subject) : mine !== undefined && mine !== null ? <span className="font-sans text-[1.0625rem] tracking-normal text-mist">You can still change it.</span> : null}</p>
          {error && <p role="alert" className="mt-2 font-medium text-signal-bright">{error}</p>}
        </motion.div>
        <aside className="border-line pb-6 lg:border-l lg:py-6 lg:pl-7"><Scores players={view.players} scores={view.scores} selfId={selfId} done={revealed ? undefined : view.answered} className="max-lg:border-t max-lg:border-line" /></aside>
      </div>
    </div>
  )
}

/** One line that says what just happened, from where you sit. */
function verdict(view: KnowMeView, selfId: string | undefined, subject: Person): string {
  if (view.truth === null) return `${subject.name} didn’t answer in time, so no points`
  const guessers = view.players.filter((p) => p.id !== subject.id)
  const right = guessers.filter((p) => view.guesses[p.id] === view.truth)
  if (subject.id === selfId) {
    if (right.length === 0) return 'Nobody saw that coming'
    if (right.length === guessers.length) return `${right.length === 1 ? right[0]!.name : 'Everyone'} read you right, plus ${right.length * 50}`
    return `${right.map((p) => p.name).join(', ')} read you right, plus ${right.length * 50}`
  }
  const mine = selfId !== undefined ? view.guesses[selfId] : undefined
  if (mine === view.truth) return `You got it, plus 100`
  if (mine === undefined) return `Out of time. It was “${view.question.options[view.truth]}”`
  return `Not quite. ${subject.name} picked “${view.question.options[view.truth]}”`
}
