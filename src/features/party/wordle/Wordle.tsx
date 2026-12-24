import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Lobby, Option } from '@/features/party/Lobby'
import { Segmented } from '@/features/party/Segmented'
import { Head, Results } from '@/features/party/Table'
import { remaining, type PartyState } from '@/features/party/useParty'
import { cn } from '@/lib/utils'
import './wordle.css'

/**
 * Wordle on screen. Your own board in the middle with a keyboard under it;
 * everyone else as small colour-only boards beside it, so you can watch them
 * close in without seeing a single letter. Rows flip in when the server has marked
 * them — the colours always come from the server, never from a guess here.
 */

type Person = { id: string; name: string }
type Board = { guesses: string[] | null; marks: string[]; solved: boolean }

export type WordleView = {
  players: Person[]
  scores: Record<string, number>
  round: number
  rounds: number
  phase: 'play' | 'reveal' | 'over'
  word: string | null
  boards: Record<string, Board>
  solved: string[]
  roundSeconds: number
  deadline: number | null
  history: { word: string; winner: string | null; tries: number | null; points: number }[]
}

type Reply = { ok?: boolean; error?: string }

const TRIES = 6
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** A word laid out in finished tiles — the title, the answer, the words played. */
function Tiles({ word, marks, size = 'md' }: { word: string; marks?: string; size?: 'sm' | 'md' }) {
  return (
    <div className="wd-row" style={size === 'sm' ? ({ '--wd-tile': '2.1rem' } as React.CSSProperties) : undefined} aria-label={word.toUpperCase()}>
      {[...word].map((ch, i) => (
        <span key={i} className={cn('wd-tile flip', `m${marks?.[i] ?? '2'}`)} style={{ '--i': i } as React.CSSProperties} aria-hidden>
          {ch}
        </span>
      ))}
    </div>
  )
}

/** Who found the word, and for how much, until the next one. */
function RoundResult({ view, selfId, left }: { view: WordleView; selfId: string | undefined; left: number }) {
  const result = view.history.at(-1)
  if (!result) return null
  const winner = view.players.find((p) => p.id === result.winner)
  return (
    <div className="flex flex-col items-center py-6 text-center" role="status" aria-live="polite">
      <Tiles word={result.word} />
      <h3 className="title title-l mt-8">{winner ? (winner.id === selfId ? 'You got it' : `${winner.name} got it`) : 'Nobody got it'}</h3>
      {winner && result.tries && <p className="mt-3 text-[1.1rem] text-mist">In {result.tries} {result.tries === 1 ? 'try' : 'tries'}, for {result.points} points.</p>}
      <p className="mt-6 font-semibold tabular-nums">{view.round + 1 >= view.rounds ? 'Final scores' : 'Next word'} in {Math.ceil(left / 1000)}</p>
    </div>
  )
}

export function WordleSetup({ players, error, onStart }: { players: Person[]; error: string | null; onStart: (options: { rounds: number; roundSeconds: number }) => void }) {
  const [rounds, setRounds] = useState(3)
  const [seconds, setSeconds] = useState(180)
  return (
    <Lobby game="wordle" lead="Everyone races to find the same five-letter word in six tries. You can see how close the others are, but never their letters." players={players} error={error} ready label={players.length === 1 ? 'Play on your own' : `Start with ${players.length} players`} onStart={() => onStart({ rounds, roundSeconds: seconds })}>
      <Option label="Words"><Segmented label="Words" values={[1, 3, 5]} value={rounds} onChange={setRounds} /></Option>
      <Option label="Time for each"><Segmented label="Time for each word" values={[120, 180, 300]} value={seconds} onChange={setSeconds} format={(v) => `${v / 60} min`} /></Option>
      <ul className="wd flex flex-wrap gap-x-7 gap-y-3 py-5">
        {([['2', 'Right letter, right place'], ['1', 'In the word, wrong place'], ['0', 'Not in the word']] as const).map(([mark, means]) => <li key={mark} className="flex items-center gap-2.5"><i className={cn('wd-tile', `m${mark}`)} style={{ '--wd-tile': '1.5rem' } as React.CSSProperties} />{means}</li>)}
      </ul>
    </Lobby>
  )
}

export function WordleTable({
  party,
  selfId,
  error,
  act,
  onJoin,
  onRematch,
  onLeaveTable,
}: {
  party: PartyState<WordleView>
  selfId: string | undefined
  error: string | null
  act: (action: string, payload?: Record<string, unknown>) => Promise<Reply>
  onJoin: () => void
  onRematch: () => void
  onLeaveTable: () => void
}) {
  const view = party.view
  const me = selfId ? view.boards[selfId] : undefined
  const playing = !!me
  const guesses = useMemo(() => me?.guesses ?? [], [me?.guesses])
  const done = !!me && (me.solved || guesses.length >= TRIES)
  const canType = view.phase === 'play' && playing && !done

  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [shake, setShake] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  /* A new word clears whatever was half-typed. */
  useEffect(() => setDraft(''), [view.round])

  /* Rows already on the board when this screen opened don't flip again. */
  const settled = useRef<{ round: number; rows: number }>({ round: view.round, rows: guesses.length })
  if (settled.current.round !== view.round) settled.current = { round: view.round, rows: 0 }

  const say = useCallback((message: string) => {
    setToast(message)
    setShake((n) => n + 1)
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 1800)
    return () => clearTimeout(timer)
  }, [toast])

  const submit = useCallback(async () => {
    if (!canType || pending) return
    if (draft.length < 5) return say('Five letters, please')
    setPending(true)
    const reply = await act('guess', { word: draft })
    setPending(false)
    if (reply.error) say(reply.error)
    else setDraft('')
  }, [act, canType, draft, pending, say])

  const press = useCallback(
    (key: string) => {
      if (!canType || pending) return
      if (key === 'enter') void submit()
      else if (key === 'back') setDraft((d) => d.slice(0, -1))
      else if (/^[a-z]$/.test(key)) setDraft((d) => (d.length < 5 ? d + key : d))
    },
    [canType, pending, submit],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      /* Typing in the room chat is not a guess. */
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      const key = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase()
      if (key === 'enter' || key === 'back' || /^[a-z]$/.test(key)) {
        e.preventDefault()
        press(key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press])

  /* The best thing each letter has been, for the keyboard. */
  const keyMarks = useMemo(() => {
    const best: Record<string, number> = {}
    guesses.forEach((g, row) => [...g].forEach((ch, i) => (best[ch] = Math.max(best[ch] ?? -1, Number(me?.marks[row]?.[i] ?? 0)))))
    return best
  }, [guesses, me?.marks])

  const [left, setLeft] = useState(() => remaining(party, view.deadline))
  useEffect(() => {
    const tick = () => setLeft(remaining(party, view.deadline))
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [party, view.deadline])
  const clock = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`
  const others = view.players.filter((p) => p.id !== selfId)
  const reveal = view.phase === 'reveal'

  if (view.phase === 'over') {
    const top = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))[0]
    const won = top && (view.scores[top.id] ?? 0) > 0
    return (
      <Results title={won ? (top.id === selfId ? 'You win' : `${top.name} wins`) : 'Tough words'} winner={won ? top.id : null} players={view.players} scores={view.scores} selfId={selfId} onAgain={onRematch} onLeave={onLeaveTable}>
        <div className="wd space-y-1.5">{view.history.map((h) => <Tiles key={h.word} word={h.word} size="sm" />)}</div>
      </Results>
    )
  }

  return (
    <div className="wd flex h-full flex-col">
      <Head
        where={`Word ${view.round + 1} of ${view.rounds}`}
        at={view.round + (reveal ? 1 : 0)}
        of={view.rounds}
        clock={<span role="timer" aria-label={reveal ? 'Round over' : `${Math.ceil(left / 1000)} seconds left`} className={cn('title text-[2.2rem] tabular-nums', !reveal && left <= 20000 && 'text-signal-bright', reveal && 'opacity-25')}>{reveal ? '0:00' : clock}</span>}
      />
      <div className="sheet grid min-h-0 flex-1 gap-x-12 overflow-y-auto max-lg:content-start lg:grid-cols-[minmax(0,1fr)_17rem]" data-lenis-prevent>
        <div className="relative flex flex-col items-center justify-center gap-5 py-4 max-lg:order-2">
          {reveal ? <RoundResult view={view} selfId={selfId} left={left} /> : (
            <>
              <div className="flex flex-col gap-1.5" aria-label="Your board">
        {Array.from({ length: TRIES }, (_, row) => {
                  const word = guesses[row]
                  const marks = me?.marks[row]
                  const current = row === guesses.length && canType
                  const letters = word ?? (current ? draft : '')
                  const fresh = !!word && row >= settled.current.rows
                  const won = !!marks && marks === '22222' && fresh
                  return (
                    <div
                      key={`${view.round}-${row}-${current ? shake : 0}`}
                      className={cn('wd-row', current && shake > 0 && 'shake', current && pending && 'pending', won && 'win')}
                      aria-label={word ? `${word.toUpperCase()}: ${[...(marks ?? '')].map((m) => (m === '2' ? 'right' : m === '1' ? 'close' : 'no')).join(', ')}` : undefined}
                    >
                      {Array.from({ length: 5 }, (_, i) => (
                        <span
                          key={i}
                          style={{ '--i': i } as React.CSSProperties}
                          className={cn('wd-tile', letters[i] && 'filled', marks && `m${marks[i]}`, fresh && 'flip')}
                        >
                          {letters[i] ?? ''}
                        </span>
                      ))}
                    </div>
                  )
                })}
              </div>
              {toast && <p role="alert" className="absolute top-3 z-10 rounded-[0.75rem] bg-chalk px-5 py-2 font-semibold text-void">{toast}</p>}
              {!playing ? <p className="flex items-center gap-4">You’re watching this one.<button type="button" className="btn btn-main" onClick={onJoin}>Join in</button></p> : done ? <p className="max-w-[34ch] text-center text-mist" role="status">That was your last try. Whoever finds it first takes the round.</p> : (
        <div className="wd-keys" aria-label="Keyboard">
                  {KEYS.map((row, r) => (
                    <div key={row} className="wd-keyrow">
                      {r === 2 && (
                        <button type="button" className="wd-key wide" onClick={() => press('enter')} disabled={pending}>
                          Enter
                        </button>
                      )}
                      {[...row].map((ch) => (
                        <button key={ch} type="button" className={cn('wd-key', keyMarks[ch] !== undefined && `m${keyMarks[ch]}`)} onClick={() => press(ch)}>
                          {ch}
                        </button>
                      ))}
                      {r === 2 && (
                        <button type="button" className="wd-key wide" onClick={() => press('back')} aria-label="Delete letter">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mx-auto">
                            <path d="M21 5H9l-7 7 7 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
                            <path d="m17 9-6 6M11 9l6 6" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {error && !toast && <p role="alert" className="font-medium text-signal-bright">{error}</p>}
        </div>
        <aside className="border-line py-3 max-lg:border-b lg:py-6">
          <ul className="flex gap-6 overflow-x-auto lg:flex-col lg:gap-0 lg:overflow-visible" aria-label="Players">
            {[...view.players.filter((p) => p.id === selfId), ...others].map((p) => {
              const b = view.boards[p.id]
              const rows = b?.marks ?? []
              const open = reveal && !!b?.guesses
              return (
                <li key={p.id} className="flex shrink-0 items-center gap-3.5 border-line lg:border-b lg:py-3">
                  {p.id !== selfId && (
                    <div className={cn('wd-mini', open && 'open')} aria-hidden>
                      {Array.from({ length: TRIES * 5 }, (_, k) => {
                        const row = Math.floor(k / 5)
                        const m = rows[row]?.[k % 5]
                        return <span key={k} className={m !== undefined ? `m${m}` : undefined}>{open ? b?.guesses?.[row]?.[k % 5] : null}</span>
                      })}
                    </div>
                  )}
                  <span className="min-w-0"><span className="block max-w-32 truncate font-semibold">{p.id === selfId ? 'You' : p.name}</span><span className="block text-[0.95rem] text-mist">{!b ? 'Watching' : b.solved ? `Got it in ${rows.length}` : rows.length >= TRIES ? 'Out of tries' : `${rows.length} of ${TRIES} tries`}</span></span>
                  <span className="title ml-auto text-[1.45rem] tabular-nums">{view.scores[p.id] ?? 0}</span>
                </li>
              )
            })}
          </ul>
        </aside>
      </div>
    </div>
  )
}
