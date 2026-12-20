import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { Camera, Check, PenLine, Shuffle, X } from 'lucide-react'

import { FaceOf } from '@/features/avatar/known'
import { Lobby, Option, Picks, Tick } from '@/features/party/Lobby'
import { Floaters, Head, Reactions, Results } from '@/features/party/Table'
import { cn } from '@/lib/utils'

/**
 * Truth or dare, on screen.
 *
 * Everyone around a bottle, a blue card and a red one to choose between.
 * Built for people who are not in the same room as much as for people who
 * are: the truth can be typed for everyone to read, a dare can come with a
 * photo, and everyone watching can react or say they are not convinced.
 */

type Person = { id: string; name: string }
type Kind = 'truth' | 'dare'
type Card = { id: string; deck: string; kind: Kind; text: string; custom: boolean; fresh?: boolean }
type Tally = { truths: number; dares: number; chickens: number }

export type TruthDareView = {
  decks: string[]
  players: Person[]
  phase: 'spin' | 'choose' | 'pick' | 'perform' | 'over'
  asker: number
  answerer: number | null
  spin: { n: number; turns: number } | null
  choice: Kind | null
  offered: Card[]
  offeredCount: number
  card: Card | null
  tally: Record<string, Tally>
  round: number
  log: { asker: string; answerer: string; kind: Kind; text: string; outcome: 'done' | 'chicken'; answer?: string }[]
  answer: string | null
  proof: string | null
  reactions: { id: number; by: string; emoji: string }[]
  doubts: string[]
}

const MODES = [
  { id: 'funny', label: 'Funny', hint: 'Bad decisions and petty confessions.' },
  { id: 'friends', label: 'Friends', hint: 'Inside jokes, honest opinions, calling each other out.' },
  { id: 'couples', label: 'Couples', hint: 'Chemistry, jealousy, things left unsaid.' },
  { id: 'deep', label: 'Deep', hint: 'Ego, insecurities, the things you dodge.' },
  { id: 'spicy', label: 'Spicy, 18 and over', hint: 'Turn-ons and risky confessions.' },
] as const

const REACTIONS = ['😂', '🔥', '😳', '💀', '👏', '🥺', '😍', '🙈'] as const
const deckLabel = (id: string) => MODES.find((d) => d.id === id)?.label ?? id
/* A truth is always blue and a dare is always red, everywhere in the game. */
const INK: Record<Kind, string> = { truth: 'bg-ultra text-card', dare: 'bg-vermilion text-press' }
const WORD: Record<Kind, string> = { truth: 'Truth', dare: 'Dare' }

// ── setup ─────────────────────────────────────────────────────────────────────

export function TruthDareSetup({ players, error, onStart }: { players: Person[]; error: string | null; onStart: (options: { decks: string[]; adults: boolean }) => void }) {
  const [decks, setDecks] = useState<string[]>(['funny', 'friends'])
  const [adults, setAdults] = useState(false)
  const spicy = decks.includes('spicy')
  const toggle = (id: string) => setDecks((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]))
  const people = players.length
  const ready = decks.length > 0 && (!spicy || adults) && people >= 2
  return (
    <Lobby game="truthdare" lead="Spin the bottle. Whoever it lands on chooses truth or dare, and whoever spun it picks the card." players={players} error={error} ready={ready} label={people < 2 ? 'Needs one more person' : decks.length === 0 ? 'Pick a deck first' : `Start with ${people} players`} onStart={() => onStart({ decks, adults })}>
      <Option label="Decks" hint="Mix as many as you like." stack><Picks label="Decks" items={MODES} chosen={(id) => decks.includes(id)} onPick={toggle} /></Option>
      {spicy && <Tick label="Everyone playing is 18 or older" on={adults} onChange={setAdults} />}
    </Lobby>
  )
}

// ── the table ─────────────────────────────────────────────────────────────────

const SPIN_MS = 3400

export function TruthDareTable({
  view,
  selfId,
  error,
  act,
  onLeaveTable,
}: {
  view: TruthDareView
  selfId: string | undefined
  error: string | null
  act: (action: string, payload?: Record<string, unknown>) => void
  onLeaveTable: () => void
}) {
  const asker = view.players[view.asker]
  const answerer = view.answerer !== null ? view.players[view.answerer] : null
  const iAsk = asker?.id === selfId
  const iAnswer = answerer?.id === selfId

  /* The bottle gets to finish spinning before anyone is asked anything. */
  const [settled, setSettled] = useState<number | null>(view.spin?.n ?? null)
  const spinning = view.phase === 'choose' && view.spin !== null && settled !== view.spin.n
  useEffect(() => {
    if (!view.spin) return
    const n = view.spin.n
    /* Spin, then a beat on whoever it landed on, then the question. */
    const timer = window.setTimeout(() => setSettled(n), SPIN_MS + 1100)
    return () => window.clearTimeout(timer)
  }, [view.spin?.n]) // eslint-disable-line react-hooks/exhaustive-deps

  /* A dare done is a small celebration, on every screen. */
  const logLength = useRef(view.log.length)
  useEffect(() => {
    if (view.log.length > logLength.current && view.log.at(-1)?.outcome === 'done') {
      void confetti({ particleCount: 90, spread: 75, startVelocity: 38, origin: { y: 0.65 }, colors: ['#2331d6', '#e4452a', '#eca62c', '#f9f2de'], disableForReducedMotion: true })
    }
    logLength.current = view.log.length
  }, [view.log])

  if (view.phase === 'over') return <Summary view={view} selfId={selfId} onLeaveTable={onLeaveTable} />

  const status =
    view.phase === 'spin'
      ? iAsk
        ? 'Your turn to spin'
        : `${asker?.name} is spinning`
      : spinning
        ? 'Round it goes'
        : view.phase === 'choose'
          ? iAnswer
            ? 'Truth or dare?'
            : `${answerer?.name} is choosing`
          : view.phase === 'pick'
            ? iAsk
              ? `Pick ${answerer?.name}’s ${view.choice}`
              : `${asker?.name} is picking ${iAnswer ? 'your' : `${answerer?.name}’s`} ${view.choice}`
            : iAnswer
              ? 'You’re up'
              : `${answerer?.name} is up`

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
      <Head where={`Round ${view.round}`}>
        <p role="status" aria-live="polite" className="title title-s truncate sm:text-[1.6rem]">{status}</p>
      </Head>

      <div className="sheet grid min-h-0 flex-1 gap-x-12 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {/* Centred with auto margins, so content taller than the screen scrolls from its top. */}
        <div data-lenis-prevent className="relative flex min-h-0 flex-col items-center overflow-y-auto py-6 [&>*:not(.absolute)]:my-auto">
          <Floaters reactions={view.reactions} />
          <AnimatePresence mode="wait">
            {(view.phase === 'spin' || spinning) && (
              <Scene key="arena">
                <Arena view={view} selfId={selfId} landed={!spinning && view.phase !== 'spin'} />
                {view.phase === 'spin' && (iAsk ? <button type="button" autoFocus onClick={() => act('spin')} className="btn btn-blue mt-6 min-h-14 px-9 text-[1.1rem]">Spin the bottle</button> : <p className="mt-6 text-mist">Waiting for {asker?.name} to spin.</p>)}
              </Scene>
            )}
            {view.phase === 'choose' && !spinning && <Scene key={`choose-${view.round}`}><Choose canChoose={iAnswer} who={answerer?.name ?? ''} onChoose={(kind) => act('choose', { kind })} /></Scene>}
            {view.phase === 'pick' && <Scene key={`pick-${view.round}`}>{iAsk ? <Picker view={view} answerer={answerer} act={act} /> : <Waiting view={view} />}</Scene>}
            {view.phase === 'perform' && view.card && <Scene key={`perform-${view.round}`}><Perform view={view} selfId={selfId} answerer={answerer} asker={asker} iAnswer={iAnswer} iAsk={iAsk} act={act} /></Scene>}
          </AnimatePresence>
          {error && <p role="alert" className="mt-3 text-center font-medium text-signal-bright">{error}</p>}
          <details className="mt-6 w-full border-t border-line pt-4 lg:hidden"><summary className="cursor-pointer font-semibold">Who’s done what</summary><Side view={view} selfId={selfId} act={act} /></details>
        </div>
        <aside data-lenis-prevent className="hidden min-h-0 overflow-y-auto border-l border-line py-6 pl-7 lg:block"><Side view={view} selfId={selfId} act={act} /></aside>
      </div>
    </div>
  )
}

function Scene({ children }: { children: ReactNode }) {
  return <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex w-full flex-col items-center">{children}</motion.div>
}

/** Everyone around a table, and the bottle that decides. */
function Arena({ view, selfId, landed }: { view: TruthDareView; selfId: string | undefined; landed: boolean }) {
  const n = view.players.length
  const angleOf = (i: number) => (i / n) * 360
  /* Cumulative, so each spin carries on from where the last one stopped. */
  const rotation = useRef(view.answerer !== null ? angleOf(view.answerer) : 0)
  const [target, setTarget] = useState(rotation.current)
  useEffect(() => {
    if (!view.spin || view.answerer === null) return
    const want = angleOf(view.answerer)
    const base = rotation.current - (rotation.current % 360)
    const next = base + (view.spin.turns + 2) * 360 + want
    rotation.current = next
    setTarget(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.spin?.n])

  return (
    <div className="relative aspect-square w-[min(30rem,88vw,54dvh)]">
      <div aria-hidden className="absolute inset-[17%] translate-x-[4%] translate-y-[6%] rounded-full bg-press/85" />
      <div aria-hidden className="absolute inset-[17%] rounded-full border-[1.5px] border-press bg-gold" />
      {view.players.map((p, i) => {
        const a = ((angleOf(i) - 90) * Math.PI) / 180
        const chosen = landed && i === view.answerer
        return (
          <div key={p.id} className={cn('absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 transition-transform duration-300', chosen && 'scale-120')} style={{ left: `${50 + Math.cos(a) * 43}%`, top: `${50 + Math.sin(a) * 43}%` }}>
            <FaceOf id={p.id} className="size-14 sm:size-16" />
            <span className={cn('max-w-28 truncate rounded-full border-[1.5px] border-press px-2.5 text-[0.92rem] font-semibold', i === view.asker ? 'bg-press text-paper' : chosen ? 'bg-vermilion text-press' : 'bg-card text-press')}>{p.id === selfId ? 'You' : p.name}</span>
          </div>
        )
      })}
      {/* Fast at first, then easing to a stop like a real one. */}
      <motion.div className="absolute left-1/2 top-1/2 h-[44%] w-[14%] -translate-x-1/2 -translate-y-1/2" initial={false} animate={{ rotate: target }} transition={{ duration: SPIN_MS / 1000, ease: [0.15, 0.85, 0.25, 1] }}>
        <svg viewBox="0 0 40 130" className="size-full overflow-visible" aria-hidden>
          <path d="M16 11h8v22c0 7 11 12 11 26v56a10 10 0 0 1-10 10H15A10 10 0 0 1 5 115V59c0-14 11-19 11-26z" fill="#1f5247" stroke="#16130f" strokeWidth="1.6" />
          <path d="M11 62c0-9 5-12 7-18v76h-3a5 5 0 0 1-4-5z" fill="#a9bb8f" />
          <rect x="14.5" y="2" width="11" height="10" rx="1.5" fill="#e4452a" stroke="#16130f" strokeWidth="1.6" />
          <rect x="5" y="76" width="30" height="24" fill="#f9f2de" stroke="#16130f" strokeWidth="1.6" />
          <path d="M12 88h16M15 83h10M15 93h10" stroke="#16130f" strokeWidth="1.6" />
        </svg>
      </motion.div>
    </div>
  )
}

function Choose({ canChoose, who, onChoose }: { canChoose: boolean; who: string; onChoose: (kind: Kind) => void }) {
  return (
    <>
      <div className="flex w-full max-w-3xl gap-3 sm:gap-6">
        {(['truth', 'dare'] as const).map((kind) => (
          <button key={kind} type="button" disabled={!canChoose} onClick={() => onChoose(kind)} className={cn('flex h-[min(24rem,48dvh)] flex-1 flex-col justify-between rounded-[1.6rem] p-5 text-left transition-transform duration-300 enabled:hover:-translate-y-2 sm:p-7', INK[kind])}>
            <span className="max-w-[16ch] text-[1.1rem] font-medium">{kind === 'truth' ? 'Answer it honestly, in front of everyone.' : 'Do it, and prove it.'}</span>
            <span className="title text-[clamp(2.6rem,8vw,6rem)]">{WORD[kind]}</span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-[1.1rem] text-mist">{canChoose ? 'Your choice.' : `It’s ${who}’s choice.`}</p>
    </>
  )
}

/** For everyone but the asker: cards face down while one is chosen. */
function Waiting({ view }: { view: TruthDareView }) {
  return (
    <>
      <div className="flex" aria-hidden>
        {Array.from({ length: view.offeredCount || 3 }, (_, i) => (
          <div key={i} className={cn('arrive h-56 w-40 rounded-[1.1rem] border-[1.5px] border-press p-3', INK[view.choice ?? 'truth'], i > 0 && '-ml-16')} style={{ rotate: `${(i - 1) * 8}deg`, ['--i' as string]: i }}>
            <span className="grid size-full place-items-center rounded-[0.6rem] border-[1.5px] border-current"><span className="title text-[3rem]">{WORD[view.choice ?? 'truth'][0]}</span></span>
          </div>
        ))}
      </div>
      <p className="mt-8 text-[1.1rem] text-mist">The card is being chosen.</p>
    </>
  )
}

function Picker({ view, answerer, act }: { view: TruthDareView; answerer: Person | null | undefined; act: (action: string, payload?: Record<string, unknown>) => void }) {
  const [writing, setWriting] = useState(false)
  const [custom, setCustom] = useState('')
  const truth = view.choice === 'truth'
  return (
    <div className="w-full max-w-4xl">
      <p className="text-[1.1rem] text-mist">{answerer?.name} chose {view.choice}. Deal them one of these.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {view.offered.map((card, i) => (
          <button key={card.id} type="button" onClick={() => act('pick', { index: i })} className={cn('arrive flex min-h-44 flex-col justify-between gap-6 rounded-[1.2rem] p-5 text-left transition-transform hover:-translate-y-1.5 sm:min-h-64', INK[view.choice ?? 'truth'])} style={{ ['--i' as string]: i }}>
            <span className="title text-[1.4rem] leading-[1.12]">{card.text}</span>
            <span className="font-medium">{deckLabel(card.deck)}{card.fresh && ', new'}</span>
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => act('shuffle')} className="btn btn-small"><Shuffle aria-hidden className="size-4.5" /> Three different ones</button>
        <button type="button" onClick={() => setWriting((w) => !w)} aria-expanded={writing} className="btn btn-small"><PenLine aria-hidden className="size-4.5" /> Write my own</button>
      </div>
      {writing && (
        <form className="mt-4 flex max-w-2xl gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim().length >= 3) act('custom', { text: custom }) }}>
          <label htmlFor="td-custom" className="sr-only">Your own {view.choice}</label>
          <input id="td-custom" autoFocus value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={200} placeholder={truth ? 'Ask them anything' : 'Dare them to'} className="field" />
          <button type="submit" disabled={custom.trim().length < 3} className="btn btn-ink">Use it</button>
        </form>
      )}
    </div>
  )
}

/** The card, turned over, and everything people apart need to play it. */
function Perform({ view, selfId, answerer, asker, iAnswer, iAsk, act }: { view: TruthDareView; selfId: string | undefined; answerer: Person | null | undefined; asker: Person | undefined; iAnswer: boolean; iAsk: boolean; act: (action: string, payload?: Record<string, unknown>) => void }) {
  const card = view.card!
  const truth = card.kind === 'truth'
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const doubting = selfId ? view.doubts.includes(selfId) : false
  const others = view.players.length - 1

  async function sendPhoto(input: File) {
    setSending(true)
    try {
      act('proof', { image: await shrink(input) })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="w-full max-w-3xl">
      <div className={cn('flex min-h-[min(20rem,36dvh)] flex-col justify-between gap-8 rounded-[1.6rem] p-6 sm:p-9', INK[card.kind])}>
        <p className="flex flex-wrap justify-between gap-x-6 font-medium">
          <span>{WORD[card.kind]} for {answerer?.id === selfId ? 'you' : answerer?.name}</span>
          <span>{card.custom ? `Written by ${asker?.id === selfId ? 'you' : asker?.name}` : deckLabel(card.deck)}</span>
        </p>
        <p className="title text-[clamp(1.8rem,4.4vw,3.6rem)] leading-[1.04]">{card.text}</p>
      </div>

      {view.answer && <blockquote className="mt-5 border-l-4 border-ultra pl-5"><p className="text-mist">{answerer?.id === selfId ? 'Your answer' : `${answerer?.name} says`}</p><p className="title title-m mt-1 leading-tight">{view.answer}</p></blockquote>}
      {view.proof && <figure className="mt-5 inline-block"><img src={view.proof} alt={`${answerer?.name}’s dare`} className="max-h-72 w-auto rounded-[0.9rem] border-[1.5px] border-chalk object-contain" /><figcaption className="mt-2 text-mist">Proof, from {answerer?.id === selfId ? 'you' : answerer?.name}</figcaption></figure>}

      {iAnswer && truth && !view.answer && (
        <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) act('answer', { text: draft }) }}>
          <label htmlFor="td-answer" className="sr-only">Your answer</label>
          <input id="td-answer" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={280} placeholder="Type it, or just say it out loud" className="field" />
          <button type="submit" disabled={!draft.trim()} className="btn btn-ink">Send</button>
        </form>
      )}
      {iAnswer && !truth && !view.proof && (
        <>
          <input ref={file} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void sendPhoto(f); e.target.value = '' }} />
          <button type="button" disabled={sending} onClick={() => file.current?.click()} className="btn btn-small mt-5"><Camera aria-hidden className="size-4.5" /> {sending ? 'Sending' : 'Send a photo to prove it'}</button>
        </>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Reactions emoji={REACTIONS} onReact={(emoji) => act('react', { emoji })} />
        {!iAnswer && <button type="button" onClick={() => act('doubt')} aria-pressed={doubting} className="choice">Not convinced</button>}
      </div>
      {view.doubts.length > 0 && <p className="mt-2 font-medium">{view.doubts.length} of {others} not convinced{view.doubts.length * 2 > others ? '. Do it properly!' : '.'}</p>}

      {(iAnswer || iAsk) && (
        <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
          <button type="button" onClick={() => act('done')} className="btn btn-blue min-h-14 flex-1 text-[1.1rem]"><Check aria-hidden className="size-5" strokeWidth={3} /> Done</button>
          <button type="button" onClick={() => act('chicken')} className="btn min-h-14 flex-1 text-[1.1rem]"><X aria-hidden className="size-5" /> Chicken out</button>
        </div>
      )}
    </div>
  )
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Who's here, how brave they've been, and what's been said. */
function Side({ view, selfId, act }: { view: TruthDareView; selfId: string | undefined; act: (action: string, payload?: Record<string, unknown>) => void }) {
  return (
    <>
      <ul aria-label="Players">
        {view.players.map((p, i) => {
          const t = view.tally[p.id] ?? { truths: 0, dares: 0, chickens: 0 }
          return (
            <li key={p.id} className="flex items-center gap-3 border-b border-line py-2.5">
              <FaceOf id={p.id} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.id === selfId ? 'You' : p.name}{i === view.asker && <span className="font-normal text-mist">, spinning</span>}</span>
                <span className="block text-[0.95rem] text-mist">{[t.truths && count(t.truths, 'truth'), t.dares && count(t.dares, 'dare'), t.chickens && `${t.chickens} dodged`].filter(Boolean).join(', ') || 'Nothing yet'}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {view.log.length > 0 && (
        <>
          <h3 className="title title-s mt-7">So far</h3>
          <ul className="mt-2 space-y-3">
            {view.log.slice(-5).reverse().map((l, i) => (
              <li key={`${view.log.length}-${i}`}><strong className="font-semibold">{l.answerer}</strong> {l.outcome === 'chicken' ? 'chickened out' : l.kind === 'truth' ? 'told the truth' : 'did the dare'}{l.answer && <span className="block text-mist">“{l.answer}”</span>}</li>
            ))}
          </ul>
        </>
      )}
      <button type="button" onClick={() => act('skip')} className="btn btn-small mt-7">Skip this turn</button>
    </>
  )
}

function Summary({ view, selfId, onLeaveTable }: { view: TruthDareView; selfId: string | undefined; onLeaveTable: () => void }) {
  const brave = [...view.players].sort((a, b) => (view.tally[b.id]?.dares ?? 0) - (view.tally[a.id]?.dares ?? 0) || (view.tally[a.id]?.chickens ?? 0) - (view.tally[b.id]?.chickens ?? 0))[0]
  const dared = brave && (view.tally[brave.id]?.dares ?? 0) > 0
  return (
    <Results title={dared ? (brave.id === selfId ? 'You were the bravest' : `${brave.name} was the bravest`) : 'That’s the bottle put away'} line={`${count(view.log.length, 'round')} played.`} winner={dared ? brave.id : null} players={view.players} selfId={selfId} onLeave={onLeaveTable}>
      <ul className="rule">
        {view.log.slice(-5).reverse().map((l, i) => (
          <li key={i} className="border-b border-line py-3.5">
            <span className="block text-mist">{l.answerer}, {l.kind}, {l.outcome === 'chicken' ? 'chickened out' : 'did it'}</span>
            <span className="block font-semibold">{l.text}</span>
            {l.answer && <span className="block">“{l.answer}”</span>}
          </li>
        ))}
      </ul>
    </Results>
  )
}

/** A photo, small enough to send to everyone: longest side 640px, JPEG. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.8, 0.65, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', quality)
    if (url.length < 230_000) return url
  }
  return canvas.toDataURL('image/jpeg', 0.4)
}
