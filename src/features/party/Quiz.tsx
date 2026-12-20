import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { Check, X } from 'lucide-react'

import { FaceOf } from '@/features/avatar/known'
import { ClipPlayer, type ClipMedia, type ClipStatus } from '@/features/party/ClipPlayer'
import { Lobby, Option, Picks, Tick } from '@/features/party/Lobby'
import { Segmented } from '@/features/party/Segmented'
import { Floaters, Head, Reactions, Results, Scores, Seconds } from '@/features/party/Table'
import { remaining, type PartyState } from '@/features/party/useParty'
import { petCue } from '@/features/pet/petCues'
import { cn } from '@/lib/utils'

/**
 * Live trivia and guess the song, on screen.
 *
 * Both games are the same underneath: a beat to get ready, four options
 * against the clock, a reveal. So they share this table, and the song quiz
 * swaps the question for a record that turns while the clip plays.
 */

type Person = { id: string; name: string }
type Power = 'fifty' | 'skip' | 'time'
type Act = (action: string, payload?: Record<string, unknown>) => void

export type QuizView = {
  players: Person[]
  scores: Record<string, number>
  streaks: Record<string, number>
  best: Record<string, number>
  round: number
  rounds: number
  phase: 'ready' | 'question' | 'reveal' | 'over'
  gains: Record<string, number>
  opensAt: number
  deadline: number | null
  seconds: number
  readyMs: number
  playbackLoading?: boolean
  playbackStarting?: boolean
  soundBlocked?: number
  playbackError?: string | null
  item: {
    prompt: string
    tag: string
    category?: string | null
    difficulty?: string | null
    attribution?: { label: string; url: string; license: string; licenseUrl: string } | null
    options: string[]
    answer: number | null
    media: ClipMedia | null
    reveal: { title: string; artist: string | null; artwork: string | null } | null
  } | null
  picks: Record<string, { option: number; ms: number }>
  answered: string[]
  powers?: Power[]
  hidden?: number[]
  extraMs?: number
  fact?: string | null
  reactions?: { id: number; by: string; emoji: string }[]
}

const TRIVIA_CATEGORIES = [
  { id: 'bollywood', label: 'Bollywood' },
  { id: 'cricket', label: 'Cricket' },
  { id: 'movies', label: 'Movies' },
  { id: 'music', label: 'Music' },
  { id: 'gk', label: 'General knowledge' },
] as const

const SONG_CATEGORIES = [
  { id: 'bollywood', label: 'Bollywood hits', hint: 'The big Hindi songs' },
  { id: 'punjabi', label: 'Punjabi bangers', hint: 'Anthems, old and new' },
  { id: 'global', label: 'English hits', hint: 'Pop and chart hits' },
  { id: 'desiHipHop', label: 'Desi hip-hop', hint: 'Rap from across India' },
  { id: 'throwbacks', label: '90s and 2000s', hint: 'English classics' },
  { id: 'indie', label: 'Indie and alt', hint: 'A bit left of the dial' },
] as const

type SongDifficulty = 'easy' | 'medium' | 'hard' | 'ramp'
const SONG_DIFFICULTIES: { id: SongDifficulty; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: '15 seconds of something familiar' },
  { id: 'medium', label: 'Standard', hint: '10 seconds, closer answers' },
  { id: 'hard', label: 'Hard', hint: '6 seconds, very close answers' },
  { id: 'ramp', label: 'Gets harder', hint: 'Starts at 15 seconds, ends at 6' },
]

/* The four answers, in the four inks. Letters carry the meaning; colour is decoration. */
const TILES = ['bg-ultra text-card', 'bg-vermilion text-press', 'bg-gold text-press', 'bg-bottle text-card']
const CONFETTI = ['#2331d6', '#e4452a', '#f0b429', '#f1e7cb']
const REACTIONS = ['🔥', '😂', '😱', '👏', '💀', '🤯', '❤️', '😭'] as const

// ── setup ─────────────────────────────────────────────────────────────────────

const startLabel = (people: number) => (people === 1 ? 'Play on your own' : `Start with ${people} players`)

export function TriviaSetup({ players, error, onStart }: { players: Person[]; error: string | null; onStart: (options: { categories: string[]; rounds: number; seconds: number; lateJoin: boolean }) => void }) {
  const [categories, setCategories] = useState<string[]>(TRIVIA_CATEGORIES.map((c) => c.id))
  const [rounds, setRounds] = useState(10)
  const [seconds, setSeconds] = useState(15)
  const [lateJoin, setLateJoin] = useState(true)
  const toggle = (id: string) => setCategories((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  return (
    <Lobby game="trivia" lead="Everyone gets the same question at the same moment. Being right scores, and being right first scores more." players={players} error={error} ready={categories.length > 0} label={categories.length === 0 ? 'Pick a subject first' : startLabel(players.length)} onStart={() => onStart({ categories, rounds, seconds, lateJoin })}>
      <Option label="Subjects" stack>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Subjects">
          {TRIVIA_CATEGORIES.map((c) => <button key={c.id} type="button" aria-pressed={categories.includes(c.id)} onClick={() => toggle(c.id)} className="choice">{c.label}</button>)}
        </div>
      </Option>
      <Option label="Questions"><Segmented label="Questions" values={[5, 10, 15, 20]} value={rounds} onChange={setRounds} /></Option>
      <Option label="Seconds for each"><Segmented label="Seconds for each question" values={[10, 15, 20]} value={seconds} onChange={setSeconds} /></Option>
      <Tick label="Let people join late" on={lateJoin} onChange={setLateJoin} />
    </Lobby>
  )
}

export function SongQuizSetup({ players, error, starting = false, onStart }: { players: Person[]; error: string | null; starting?: boolean; onStart: (options: { categories: string[]; difficulty: SongDifficulty; rounds: number; lateJoin: boolean }) => void }) {
  const [categories, setCategories] = useState<string[]>(['bollywood', 'punjabi', 'global'])
  const [difficulty, setDifficulty] = useState<SongDifficulty>('medium')
  const [rounds, setRounds] = useState(10)
  const [lateJoin, setLateJoin] = useState(true)
  const toggle = (id: string) => setCategories((current) => {
    if (current.includes(id)) return current.length === 1 ? current : current.filter((category) => category !== id)
    return current.length === 3 ? current : [...current, id]
  })
  return (
    <Lobby game="songquiz" lead="One clip, four believable answers. The music starts on its own, so listen closely. It never looks at your likes, playlists or history." players={players} error={error} ready={categories.length > 0} busy={starting} label={starting ? 'Choosing the songs' : startLabel(players.length)} onStart={() => onStart({ categories, difficulty, rounds, lateJoin })}>
      <Option label="Music" hint="Up to three." stack><Picks label="Music" items={SONG_CATEGORIES} chosen={(id) => categories.includes(id)} off={(id) => !categories.includes(id) && categories.length === 3} onPick={toggle} /></Option>
      <Option label="Difficulty" stack><Picks label="Difficulty" items={SONG_DIFFICULTIES} chosen={(id) => difficulty === id} onPick={setDifficulty} /></Option>
      <Option label="Songs"><Segmented label="Songs" values={[5, 10, 15]} value={rounds} onChange={setRounds} /></Option>
      <Tick label="Let people join late" on={lateJoin} onChange={setLateJoin} />
    </Lobby>
  )
}

// ── the table ─────────────────────────────────────────────────────────────────

export function QuizTable({
  party,
  selfId,
  error,
  act,
  onJoin,
  onLeaveTable,
  onPlayAgain,
}: {
  party: PartyState<QuizView>
  selfId: string | undefined
  error: string | null
  act: Act
  onJoin: () => void
  onLeaveTable: () => void
  onPlayAgain?: () => void
}) {
  const view = party.view
  const item = view.item
  const playing = selfId !== undefined && view.players.some((p) => p.id === selfId)
  const mine = selfId !== undefined ? view.picks[selfId] : undefined
  const revealed = view.phase === 'reveal'
  const song = !!item?.media || !!item?.reveal

  useEffect(() => {
    if (!song || !playing || view.phase !== 'question' || mine) return
    const pick = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !/^[1-4]$/.test(event.key)) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]'))) return
      const option = Number(event.key) - 1
      if (option >= (item?.options.length ?? 0) || view.hidden?.includes(option)) return
      event.preventDefault()
      act('answer', { option })
    }
    window.addEventListener('keydown', pick)
    return () => window.removeEventListener('keydown', pick)
  }, [song, playing, view.phase, view.hidden, item?.options.length, mine, act])

  const [left, setLeft] = useState(() => remaining(party, view.deadline))
  useEffect(() => {
    const tick = () => setLeft(remaining(party, view.deadline))
    tick()
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [party, view.deadline])

  /* Clip playback — the media stays mounted across rounds so the player isn't rebuilt. */
  const [clip, setClip] = useState<ClipStatus>('loading')
  const [unlock, setUnlock] = useState(0)
  const partyRef = useRef(party)
  useEffect(() => {
    partyRef.current = party
  }, [party])
  const elapsed = () => {
    const p = partyRef.current
    if (p.view.phase === 'ready') return 0
    return Math.max(0, p.serverTime + (Date.now() - p.receivedAt) - p.view.opensAt)
  }

  /* A right answer is a moment — confetti on the screen of whoever got it. */
  const myGain = selfId ? view.gains[selfId] : undefined
  const celebrated = useRef(-1)
  const answered = mine !== undefined
  useEffect(() => {
    if (!revealed || celebrated.current === view.round) return
    celebrated.current = view.round
    if (myGain) {
      void confetti({ particleCount: 70, spread: 70, startVelocity: 34, origin: { y: 0.55 }, colors: CONFETTI, disableForReducedMotion: true })
      petCue('right')
    } else if (answered) petCue('wrong')
  }, [revealed, myGain, view.round, answered])

  if (view.phase === 'over') return <Podium view={view} selfId={selfId} onLeaveTable={onLeaveTable} onPlayAgain={onPlayAgain} />
  if (!item) return null

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
      {item.media && <ClipPlayer media={item.media} playing={view.phase === 'question' || !!view.playbackStarting || revealed} preparing={!!view.playbackLoading} confirming={!!view.playbackStarting} syncAt={view.phase === 'question' ? view.opensAt : 0} elapsedMs={elapsed} onStatus={(status) => {
        setClip(status)
        if (status === 'ready' && playing) act('clip-ready', { round: view.round, ref: item.media!.ref })
        if (status === 'playing' && playing && view.playbackStarting) act('clip-playing', { round: view.round, ref: item.media!.ref })
        if (status === 'blocked' && playing) act('clip-blocked', { round: view.round, ref: item.media!.ref })
      }} unlock={unlock} onUnavailable={(ref, code) => {
        if (playing) act('clip-failed', { round: view.round, ref, code })
      }} />}

      <Head where={`${song ? 'Song' : 'Question'} ${view.round + 1} of ${view.rounds}`} share={(view.round + (revealed ? 1 : 0)) / view.rounds}>
        <span className="flex items-center gap-4">
          {view.phase === 'question' && <span className="hidden text-mist sm:inline">{view.answered.length} of {view.players.length} answered</span>}
          <Seconds left={left} active={view.phase === 'question'} />
        </span>
      </Head>

      <div className="sheet grid min-h-0 flex-1 gap-x-12 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div data-lenis-prevent className="relative -mx-2 flex min-h-0 flex-col overflow-y-auto px-2 py-6">
          <Floaters reactions={view.reactions ?? []} />
          <AnimatePresence mode="wait">
            {view.phase === 'ready' && !song ? (
              <motion.div key={`next-${view.round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="my-auto">
                <p className="text-[1.2rem] text-mist">Next, a question about</p>
                <p className="title title-xl mt-2">{item.tag}</p>
                <p className="title mt-8 text-[4rem] text-gold tabular-nums">{Math.max(1, Math.ceil(left / 1000))}</p>
              </motion.div>
            ) : (
              <motion.div key={`q-${view.round}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="my-auto">
                {song ? <SongStage view={view} clip={clip} left={left} onUnlock={() => setUnlock((n) => n + 1)} onRetry={playing ? () => act('clip-retry', { round: view.round }) : undefined} /> : (
                  <>
                    <p className="text-mist">{item.tag}</p>
                    <h2 className="title mt-2 text-[clamp(1.75rem,3.8vw,3.3rem)] leading-[1.06]">{item.prompt}</h2>
                  </>
                )}
                {item.options.length > 0 && (
                  <div className="mt-7 grid gap-3 sm:grid-cols-2">
                    {item.options.map((option, i) => (
                      <Tile key={`${view.round}-${i}`} index={i} text={option} view={view} mine={mine?.option} locked={mine !== undefined || !playing || view.phase !== 'question'} onPick={() => act('answer', { option: i })} />
                    ))}
                  </div>
                )}
                {revealed && <Verdict view={view} playing={playing} gain={myGain ?? 0} skipped={mine?.option === -1} answered={mine !== undefined} streak={selfId ? (view.streaks[selfId] ?? 0) : 0} />}
                {!revealed && mine && mine.option !== -1 && <p className="mt-5 text-mist">Your answer is in. Waiting for the others.</p>}
                {song && view.phase === 'question' && !mine && playing && <p className="mt-5 hidden text-mist md:block">Press 1 to 4, or choose one.</p>}
                {revealed && item.attribution && <p className="mt-4 text-[0.95rem] text-mist">Question from <a className="link" href={item.attribution.url} target="_blank" rel="noreferrer">{item.attribution.label}</a>, <a className="link" href={item.attribution.licenseUrl} target="_blank" rel="noreferrer">{item.attribution.license}</a></p>}
              </motion.div>
            )}
          </AnimatePresence>
          {!playing && <button type="button" onClick={onJoin} className="btn btn-blue mt-6 self-start">Join in</button>}
          {error && <p role="alert" className="mt-4 font-medium text-signal-bright">{error}</p>}
          {playing && !song && <PowerUps view={view} act={act} answered={mine !== undefined} />}
          <details className="mt-5 border-t border-line pt-4 lg:hidden"><summary className="cursor-pointer font-semibold">Scores</summary><Scores players={view.players} scores={view.scores} gains={revealed ? view.gains : undefined} done={view.phase === 'question' ? view.answered : undefined} selfId={selfId} /></details>
        </div>

        <aside data-lenis-prevent className="hidden min-h-0 flex-col justify-between gap-6 overflow-y-auto border-l border-line py-6 pl-7 lg:flex">
          <Scores players={view.players} scores={view.scores} gains={revealed ? view.gains : undefined} done={view.phase === 'question' ? view.answered : undefined} selfId={selfId} />
          <Reactions emoji={REACTIONS} disabled={!playing} onReact={(emoji) => act('react', { emoji })} />
        </aside>
      </div>
    </div>
  )
}

function Tile({ index, text, view, mine, locked, onPick }: { index: number; text: string; view: QuizView; mine: number | undefined; locked: boolean; onPick: () => void }) {
  const revealed = view.phase === 'reveal'
  const right = revealed && view.item?.answer === index
  const picked = mine === index
  const wrong = revealed && picked && !right
  const ruledOut = (view.hidden ?? []).includes(index)
  const pickers = revealed ? view.players.filter((p) => view.picks[p.id]?.option === index) : []
  const live = !locked && !ruledOut
  const dim = ruledOut || (revealed && !right) || (!revealed && mine !== undefined && !picked)
  return (
    <button
      type="button"
      disabled={!live}
      onClick={onPick}
      aria-label={`${'ABCD'[index]}: ${text}${right ? ', correct' : ''}${wrong ? ', not this one' : ''}${picked && !revealed ? ', your answer' : ''}${ruledOut ? ', ruled out' : ''}`}
      className={cn('flex min-h-20 items-center gap-4 rounded-[1.1rem] px-5 py-4 text-left transition-[opacity,transform] duration-200 enabled:hover:-translate-y-1 sm:min-h-28', TILES[index], dim && 'opacity-30', (picked || right) && 'outline-4 outline-offset-3 outline-chalk')}
    >
      <span aria-hidden className="title w-[1.1em] shrink-0 text-[2rem] opacity-75">{right ? <Check className="size-8" strokeWidth={3} /> : wrong ? <X className="size-8" strokeWidth={3} /> : 'ABCD'[index]}</span>
      <span className={cn('min-w-0 flex-1 text-[clamp(1.05rem,1.7vw,1.35rem)] font-semibold leading-tight', ruledOut && 'line-through')}>{text}</span>
      {pickers.length > 0 && <span className="flex -space-x-2">{pickers.slice(0, 4).map((p) => <FaceOf key={p.id} id={p.id} name={p.name} className="size-9" />)}</span>}
    </button>
  )
}

/** What happened, and a line about it. */
function Verdict({ view, playing, gain, skipped, answered, streak }: { view: QuizView; playing: boolean; gain: number; skipped: boolean; answered: boolean; streak: number }) {
  /* On a phone this lands below the answers, so bring it up to where the eyes are. */
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = setTimeout(() => box.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 450)
    return () => clearTimeout(timer)
  }, [])
  const title = gain > 0 ? `Right, plus ${gain}` : skipped ? 'Skipped' : answered ? 'Not that one' : 'Out of time'
  return (
    <div ref={box} role="status" className="mt-7">
      {playing && <p className={cn('title title-m', gain > 0 && 'text-gold')}>{title}{gain > 0 && streak >= 2 && <span className="text-chalk">. {streak} in a row</span>}</p>}
      {view.fact && <p className="mt-2 max-w-[60ch] text-[1.1rem] text-mist">{view.fact}</p>}
    </div>
  )
}

function PowerUps({ view, act, answered }: { view: QuizView; act: Act; answered: boolean }) {
  const can = view.phase === 'question' && !answered
  const list: { kind: Power; label: string }[] = [{ kind: 'fifty', label: 'Remove two' }, { kind: 'time', label: '10 more seconds' }, { kind: 'skip', label: 'Skip it' }]
  return (
    <div className="mt-6 flex shrink-0 flex-wrap items-center gap-2" role="group" aria-label="One use each">
      {list.map(({ kind, label }) => {
        const has = (view.powers ?? []).includes(kind)
        return <button key={kind} type="button" disabled={!has || !can} onClick={() => act('power', { kind })} className={cn('btn btn-small', !has && 'line-through')}>{label}{!has && <span className="sr-only"> (used)</span>}</button>
      })}
    </div>
  )
}

function SongStage({ view, clip, left, onUnlock, onRetry }: { view: QuizView; clip: ClipStatus; left: number; onUnlock: () => void; onRetry?: () => void }) {
  const reveal = view.phase === 'reveal' ? view.item?.reveal : null
  const counting = view.phase === 'ready' && !view.playbackLoading && !view.playbackStarting && !view.playbackError
  let heading = 'What’s this one called?'
  if (view.phase === 'ready') heading = 'Get ready'
  if (view.playbackStarting) heading = 'Listen'
  if (view.playbackLoading) heading = clip === 'ready' ? 'Waiting for everyone' : 'Checking the sound'
  if (view.soundBlocked) heading = 'Waiting for sound'
  if (clip === 'blocked') heading = 'Your sound is blocked'
  if (view.playbackError) heading = 'The music stopped'
  let below: ReactNode = <p className="mt-3 text-mist">{view.item!.tag}{view.item!.difficulty ? `, ${view.item!.difficulty}` : ''}</p>
  if (reveal) below = reveal.artist && <p className="mt-3 text-[1.15rem] text-mist">{reveal.artist}</p>
  else if (view.playbackError) below = <><p role="alert" className="mt-3 max-w-[44ch] font-medium text-signal-bright">{view.playbackError}</p>{onRetry && <button type="button" onClick={onRetry} className="btn btn-blue mt-4">Try again</button>}</>
  else if (clip === 'blocked') below = <><p className="mt-3 max-w-[44ch] text-mist">Your browser wants you to say yes first.{view.phase === 'ready' ? ' The round hasn’t started.' : ''}</p><button type="button" onClick={onUnlock} className="btn btn-blue mt-4">Turn the sound on</button></>
  else if (view.phase === 'question' && clip === 'error') below = <p role="status" className="mt-3 font-medium text-signal-bright">YouTube couldn’t play this clip.</p>
  return (
    <div className="flex items-center gap-6 sm:gap-10">
      <Disc spinning={(view.phase === 'question' || !!reveal) && clip === 'playing'} artwork={reveal?.artwork ?? null} count={counting ? Math.max(1, Math.ceil(left / 1000)) : null} />
      <div className="min-w-0"><h2 className="title title-l">{reveal ? reveal.title : heading}</h2>{below}</div>
    </div>
  )
}

/** A record. Turns while there is something to hear, and wears the cover once you know what it is. */
export function Disc({ spinning, artwork = null, count = null, className = 'size-[clamp(6.5rem,17vw,13rem)]' }: { spinning: boolean; artwork?: string | null; count?: number | null; className?: string }) {
  return (
    <div className={cn('relative shrink-0', className)} aria-hidden>
      <div className="absolute inset-0 rounded-full border-[1.5px] border-dusk" style={{ background: 'repeating-radial-gradient(circle at center, #0c0a08 0 3px, #2b2721 3px 4px)', animation: 'music-spin 2.4s linear infinite', animationPlayState: spinning ? 'running' : 'paused' }}>
        <div className="absolute inset-[30%] overflow-hidden rounded-full bg-vermilion">
          {artwork ? <img src={artwork} alt="" className="size-full object-cover" /> : <span className="absolute left-1/2 top-[12%] h-[18%] w-[8%] -translate-x-1/2 rounded-full bg-press" />}
        </div>
        <div className="absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper" />
      </div>
      {count !== null && <span className="title absolute inset-[30%] grid place-items-center rounded-full bg-gold text-[2.4rem] text-press">{count}</span>}
    </div>
  )
}

function Podium({ view, selfId, onLeaveTable, onPlayAgain }: { view: QuizView; selfId: string | undefined; onLeaveTable: () => void; onPlayAgain?: () => void }) {
  const ranked = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))
  const top = ranked[0] ? (view.scores[ranked[0].id] ?? 0) : 0
  const tied = ranked.length > 1 && (view.scores[ranked[1]!.id] ?? 0) === top
  /* Nobody wins a game where nobody scored, or where two people scored the most. */
  const winner = top > 0 && !tied ? ranked[0] : undefined
  useEffect(() => {
    if (top > 0) void confetti({ particleCount: 140, spread: 100, startVelocity: 42, origin: { y: 0.4 }, colors: CONFETTI, disableForReducedMotion: true })
    /* The pet takes it personally, but only if you were playing. */
    if (winner && view.players.some((p) => p.id === selfId)) petCue(winner.id === selfId ? 'win' : 'lose', winner.name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const solo = view.players.length === 1
  return (
    <Results
      title={top === 0 ? 'Nobody scored' : solo ? `${top} points` : tied ? 'It’s a tie' : winner?.id === selfId ? 'You win' : `${winner?.name} wins`}
      line={top === 0 ? 'That happens when it ends early.' : solo ? 'Not bad for one person. Try it with the others.' : `${top} points at the top.`}
      winner={winner?.id}
      players={view.players}
      scores={view.scores}
      selfId={selfId}
      note={(id) => (view.best[id] ?? 0) >= 3 && <span className="block text-mist">{view.best[id]} right in a row</span>}
      onAgain={onPlayAgain}
      onLeave={onLeaveTable}
    />
  )
}
