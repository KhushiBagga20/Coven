import { useEffect, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'

import { DrawBoard } from '@/features/party/DrawBoard'
import { Card } from '@/features/deck/Card'
import { Lobby, Option } from '@/features/party/Lobby'
import { Segmented } from '@/features/party/Segmented'
import { Head, Results, Scores, Seconds } from '@/features/party/Table'
import { remaining, type PartyState } from '@/features/party/useParty'
import { getSocket } from '@/lib/socket'
import { cn, type CSSVars } from '@/lib/utils'
import './draw.css'

/**
 * Draw and guess, on screen: the word (or its blanks) and the clock across the
 * top, the page under it, and everyone's guesses beside it.
 */

type Person = { id: string; name: string }

export type DrawView = {
  players: Person[]
  scores: Record<string, number>
  turn: number
  turns: number
  drawer: number
  phase: 'choose' | 'draw' | 'reveal' | 'over'
  choices: string[]
  word: string | null
  mask: string | null
  deadline: number | null
  drawSeconds: number
  guessed: string[]
  turnScores?: Record<string, number>
  feed: {
    id: number
    by: Person | null
    text: string
    kind: 'guess' | 'correct' | 'close' | 'system'
  }[]
}

export function DrawSetup({ players, error, onStart }: { players: Person[]; error: string | null; onStart: (options: { rounds: number; drawSeconds: number; hints: number; customWords: string[] }) => Promise<{ error?: string }> }) {
  const [starting, setStarting] = useState(false)
  const [rounds, setRounds] = useState(2)
  const [seconds, setSeconds] = useState(80)
  const [hints, setHints] = useState(2)
  const [custom, setCustom] = useState('')
  const customWords = custom.split(/[,\n]/).map((w) => w.trim()).filter(Boolean)
  const people = players.length
  return (
    <Lobby
      game="draw"
      lead="Everyone takes a turn drawing a word. The quicker you guess, the more you score, and the person drawing scores for everyone who gets it."
      players={players}
      error={error}
      ready={people >= 2}
      busy={starting}
      label={starting ? 'Starting' : people < 2 ? 'Needs one more person' : `Start with ${Math.min(people, 10)} players`}
      onStart={async () => {
        setStarting(true)
        try {
          await onStart({ rounds, drawSeconds: seconds, hints, customWords })
        } finally {
          setStarting(false)
        }
      }}
    >
      <Option label="Turns each"><Segmented label="Turns each" values={[1, 2, 3]} value={rounds} onChange={setRounds} /></Option>
      <Option label="Seconds to draw"><Segmented label="Seconds to draw" values={[60, 80, 100]} value={seconds} onChange={setSeconds} /></Option>
      <Option label="Letters given away"><Segmented label="Letters given away" values={[0, 1, 2]} value={hints} onChange={setHints} /></Option>
      <details className="border-b border-line py-4">
        <summary className="cursor-pointer font-semibold">Use your own words{customWords.length > 0 && ` (${customWords.length})`}</summary>
        <label htmlFor="draw-custom-words" className="mb-2 mt-3 block text-mist">Between 3 and 80, separated by commas or new lines. Leave it empty to use ours.</label>
        <textarea id="draw-custom-words" value={custom} maxLength={2600} onChange={(event) => setCustom(event.target.value)} spellCheck={false} placeholder="samosa, spaceship, sleepy cat" className="field min-h-28 resize-y" />
      </details>
    </Lobby>
  )
}

function useCountdown(party: PartyState<DrawView>) {
  const [left, setLeft] = useState(() => remaining(party, party.view.deadline))
  useEffect(() => {
    const tick = () => setLeft(remaining(party, party.view.deadline))
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [party])
  return left
}

type DrawAction = (action: string, payload?: Record<string, unknown>) => Promise<{ error?: string }>

export function DrawTable({
  roomId,
  party,
  selfId,
  error,
  act,
  onLeaveTable,
}: {
  roomId: string
  party: PartyState<DrawView>
  selfId: string | undefined
  error: string | null
  act: DrawAction
  onLeaveTable: () => void
}) {
  const view = party.view
  const turnAct: DrawAction = (action, payload) => act(action, { ...payload, turn: view.turn })
  const drawer = view.players[view.drawer]
  const drawing = drawer?.id === selfId
  const playing = view.players.some((p) => p.id === selfId)
  const left = useCountdown(party)
  const name = (p: Person | null | undefined) => (p?.id === selfId ? 'You' : (p?.name ?? 'Someone'))
  const [picking, setPicking] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [connected, setConnected] = useState(() => getSocket().connected)
  const surface = useRef<HTMLDivElement>(null)
  const ranked = [...view.players].sort((a, b) => (view.scores[b.id] ?? 0) - (view.scores[a.id] ?? 0))
  useEffect(() => {
    const socket = getSocket()
    const update = () => setConnected(socket.connected)
    socket.on('connect', update)
    socket.on('disconnect', update)
    return () => {
      socket.off('connect', update)
      socket.off('disconnect', update)
    }
  }, [])
  useEffect(() => {
    // iOS keeps 100dvh behind the keyboard. Fit the game to the visible area
    // instead, retaining the board and the composer together.
    const viewport = window.visualViewport
    const fit = () => {
      const box = surface.current
      if (box) box.style.setProperty('--draw-visible-height', `${(viewport?.height ?? window.innerHeight) - box.getBoundingClientRect().top}px`)
    }
    fit()
    viewport?.addEventListener('resize', fit)
    window.addEventListener('resize', fit)
    return () => {
      viewport?.removeEventListener('resize', fit)
      window.removeEventListener('resize', fit)
    }
  }, [])
  useEffect(() => {
    setPicking(false)
    setSkipping(false)
  }, [view.turn, view.phase])

  if (view.phase === 'over') {
    const top = view.scores[ranked[0]?.id ?? ''] ?? 0
    const tied = ranked.filter((p) => (view.scores[p.id] ?? 0) === top).length > 1
    return <Results title={tied ? 'It’s a tie' : `${name(ranked[0])} ${ranked[0]?.id === selfId ? 'win' : 'wins'}`} line="The drawings were questionable. The company wasn’t." winner={tied ? null : ranked[0]?.id} players={view.players} scores={view.scores} selfId={selfId} onLeave={onLeaveTable} />
  }

  const word = view.phase === 'choose' ? (drawing ? 'Pick a word' : 'Choosing a word') : (view.word ?? view.mask)
  const letters = view.phase === 'draw' && !drawing && view.mask ? view.mask.split(' ').map((w) => w.length).join(' and ') : null
  return (
    <div ref={surface} className="draw-surface">
      <Head where={<span className="max-sm:sr-only">Turn {Math.min(view.turn + 1, view.turns)} of {view.turns}</span>} at={Math.min(view.turn + 1, view.turns)} of={view.turns} clock={<Seconds left={left} />}>
        <span className="block truncate text-mist">{drawing ? 'You’re drawing' : `${drawer?.name ?? 'Someone'} is drawing`}{letters && `, ${letters} letters`}</span>
        <span className={cn('title block truncate pb-1 text-[clamp(1.4rem,3.4cqw,2.3rem)]', view.mask && !view.word && view.phase === 'draw' && 'whitespace-pre tracking-[0.22em]')} aria-label={view.word ? `The word is ${view.word}` : view.mask ? `Word hint: ${view.mask}` : undefined}>{word}</span>
      </Head>
      <div className={cn('sheet draw-table', drawing && 'draw-table--artist')}>
        <DrawBoard roomId={roomId} canvasKey={`${party.session}:${view.turn}`} canDraw={drawing && view.phase === 'draw' && connected}>
          {view.phase === 'choose' && (
            <div className="draw-overlay" data-lenis-prevent>
              <div>
                <h2 className="title text-[clamp(1.6rem,7cqw,4rem)]">{drawing ? 'What are you drawing?' : `${drawer?.name ?? 'The artist'} is choosing`}</h2>
                <p className="mt-2">{drawing ? 'Choose one, and keep it to yourself.' : 'Get ready to guess.'}</p>
                {drawing && (
                  <div className="mt-6 flex justify-center gap-2.5 sm:gap-4">
                    {view.choices.map((choice, i) => (
                      <button
                        key={choice}
                        type="button"
                        disabled={picking || !connected}
                        onClick={async () => {
                          if (picking) return
                          setPicking(true)
                          try {
                            await turnAct('pick', { index: i })
                          } finally {
                            setPicking(false)
                          }
                        }}
                        className="arrive block w-[min(28cqw,11rem)] rounded-[1.1rem] outline-offset-4 transition-[translate,rotate] duration-300 ease-(--spring) enabled:hover:-translate-y-2 disabled:opacity-60"
                        style={{ '--i': i, rotate: `${(i - (view.choices.length - 1) / 2) * 3}deg` } as CSSVars}
                      >
                        <Card suit={(['spades', 'clubs', 'hearts'] as const)[i % 3]!} rank={['A', '2', '3'][i] ?? '4'} className="aspect-[5/6] items-center justify-center px-2"><span className="title text-[clamp(0.95rem,3.6cqw,1.6rem)] capitalize [overflow-wrap:anywhere]">{choice}</span></Card>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          {view.phase === 'reveal' && (
            <div className="draw-overlay" data-lenis-prevent>
              <div>
                <p>It was</p>
                <h2 className="title mt-1 text-[clamp(2rem,10cqw,6rem)] capitalize">{view.word}</h2>
                <p className="mt-3">{view.guessed.length === 0 ? 'Nobody got that one.' : `${view.guessed.length} ${view.guessed.length === 1 ? 'person' : 'people'} got it.`} {ranked.filter((p) => (view.turnScores?.[p.id] ?? 0) > 0).slice(0, 3).map((p) => `${name(p)} +${view.turnScores?.[p.id]}`).join(', ')}</p>
              </div>
            </div>
          )}
        </DrawBoard>
        <aside className="draw-side">
          <Scores className="draw-scores" players={view.players} scores={view.scores} done={view.guessed} selfId={selfId} note={(id) => id === drawer?.id && <span className="block text-[0.95rem] text-mist">Drawing</span>} />
          <Feed key={`${party.session}:${view.turn}`} view={view} selfId={selfId} drawing={drawing} playing={playing} connected={connected} act={turnAct} error={error} />
          {drawing && (
            <button
              type="button"
              className="btn btn-small mt-2 shrink-0 self-start"
              disabled={!connected || skipping}
              onClick={async () => {
                setSkipping(true)
                try {
                  await turnAct('skip')
                } finally {
                  setSkipping(false)
                }
              }}
            >
              Skip my turn
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}

function Feed({ view, selfId, drawing, playing, connected, act, error }: { view: DrawView; selfId: string | undefined; drawing: boolean; playing: boolean; connected: boolean; act: DrawAction; error: string | null }) {
  const [guess, setGuess] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const follow = useRef(true)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const lastFeedId = view.feed.at(-1)?.id
  useEffect(() => {
    const el = list.current
    if (el && follow.current) el.scrollTop = el.scrollHeight
  }, [lastFeedId])
  const done = selfId ? view.guessed.includes(selfId) : false
  const canGuess = view.phase === 'draw' && !drawing && !done && playing
  const status = !connected ? 'Reconnecting' : !playing ? 'You’re watching this one' : drawing && view.phase === 'draw' ? 'They’re guessing' : done ? 'You got it. Keep it to yourself.' : null
  return (
    <div className="draw-feed">
      <ul
        ref={list}
        data-lenis-prevent
        className="draw-feed-list"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Guesses"
        onScroll={() => {
          const el = list.current!
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
      >
        {view.feed.map((f) => (
          <li key={f.id} className={cn('py-0.5 leading-snug [overflow-wrap:anywhere]', f.kind === 'system' && 'text-mist', f.kind === 'correct' && 'font-semibold text-good', f.kind === 'close' && 'font-semibold text-candle')}>
            {f.kind === 'guess' && <strong className="font-semibold">{f.by?.id === selfId ? 'You' : f.by?.name} </strong>}
            {f.text}
          </li>
        ))}
      </ul>
      {status && <p className="draw-feed-status shrink-0 py-1.5 font-semibold" role="status">{status}</p>}
      {!drawing && (
        <form
          className="flex shrink-0 gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const text = guess.trim()
            if (!text || !canGuess || !connected || sending || (e.nativeEvent as SubmitEvent & { isComposing?: boolean }).isComposing) return
            setSending(true)
            setSendError(null)
            try {
              const reply = await act('guess', { text })
              if (!mounted.current) return
              if (reply.error) setSendError(reply.error)
              else {
                setGuess((current) => (current.trim() === text ? '' : current))
                follow.current = true
              }
            } catch {
              if (mounted.current) setSendError('Couldn’t send. Your guess is still here.')
            } finally {
              if (mounted.current) setSending(false)
            }
          }}
        >
          <label htmlFor="draw-guess" className="sr-only">Your guess</label>
          <input
            id="draw-guess"
            className="field"
            value={guess}
            onChange={(e) => {
              setGuess(e.target.value)
              setSendError(null)
            }}
            disabled={!canGuess || !connected}
            maxLength={60}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault()
            }}
            placeholder={canGuess ? 'What is it?' : done ? 'You got it' : 'Wait for the drawing'}
          />
          <button type="submit" onPointerDown={(event) => event.preventDefault()} aria-label={sending ? 'Sending guess' : 'Send guess'} disabled={!canGuess || !connected || !guess.trim() || sending} className="btn btn-ink btn-icon size-12"><ArrowUp aria-hidden className="size-5" /></button>
        </form>
      )}
      {(sendError || error) && <p role="alert" className="shrink-0 pt-2 font-medium text-signal-bright">{sendError || error}</p>}
    </div>
  )
}
