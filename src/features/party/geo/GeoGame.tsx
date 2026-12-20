import { Spinner } from '@/components/mobius/Spinner'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Map, Maximize2, Minimize2, Navigation, RotateCcw, X } from 'lucide-react'
import { BackToGames, EndGame } from '../chrome'
import { Lobby, Option, Picks } from '../Lobby'
import { Segmented } from '../Segmented'
import { api } from '@/lib/api'
import { getSocket } from '@/lib/socket'
import { cn } from '@/lib/utils'
import type { PartyState } from '../useParty'
import { GeoMapCanvas, GeoPanorama } from './GeoCanvas'
import { CountUp, DistancePill, RoundIntro, SoundToggles } from './GeoMoments'
import { useGeoSound } from './useGeoSound'
import { sfx } from './geoSound'
import { hasBrowserMapsKey } from './mapsSdk'
import { useGeoClock } from './useGeoClock'
import { COLORS, formatDistance, MOVEMENT, type GeoAct, type GeoOptions, type GeoView, type Point } from './types'
import './geo.css'

export function GeoSetup({
  people,
  selfId,
  onStart,
  starting,
  error,
}: {
  people: { id: string; name: string }[]
  selfId?: string
  onStart: (options: GeoOptions) => void
  starting: boolean
  error: string | null
}) {
  const [options, setOptions] = useState<GeoOptions>({
    map: 'world',
    movement: 'moving',
    mode: 'classic',
    rounds: 5,
    seconds: 90,
  })
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [statusError, setStatusError] = useState('')
  const [reload, setReload] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    setStatus('loading')
    void api
      .get<{ configured: boolean }>('/geo/status', abort.signal)
      .then((result) => {
        setStatus(result.configured && hasBrowserMapsKey() ? 'ready' : 'missing')
      })
      .catch((e) => {
        if (!abort.signal.aborted) {
          setStatus('error')
          setStatusError(e.message)
        }
      })
    return () => abort.abort()
  }, [reload])
  const patch = (p: Partial<GeoOptions>) => setOptions((o) => ({ ...o, ...p }))
  const opponents = people.filter((p) => p.id !== selfId)
  const opponent = opponents.some((p) => p.id === options.opponent) ? options.opponent : opponents[0]?.id
  const canStart = status === 'ready' && !starting && (options.mode !== 'duel' || people.length >= 2)
  const duel = options.mode === 'duel'
  const note = status === 'loading' ? 'Checking the maps.' : status === 'missing' ? 'This game needs a Google Maps key, and whoever runs this site hasn’t added one yet.' : status === 'error' ? <>{statusError} <button type="button" className="link" onClick={() => setReload((n) => n + 1)}>Check again</button></> : duel && people.length < 2 ? 'A duel needs somebody to fight.' : null
  return (
    <Lobby game="geo" lead="You’re dropped on a street somewhere. A sign, a shopfront, the side they drive on. Work out where you are before your friends do." players={people} selfId={selfId} error={error} ready={canStart} busy={starting} label={starting ? 'Finding a road' : 'Let’s get lost'} note={note} onStart={() => onStart({ ...options, opponent: duel ? opponent : undefined })}>
      <Option label="Where to" stack><Picks label="Where to" items={[{ id: 'world', label: 'The whole world', hint: 'Anywhere there’s a road.' }, { id: 'india', label: 'India', hint: 'Familiar? Look closer.' }] as const} chosen={(id) => options.map === id} onPick={(map) => patch({ map })} /></Option>
      <Option label="How to play" stack>
        <Picks label="How to play" items={[{ id: 'classic', label: 'Everyone for themselves', hint: 'Up to 5,000 points a round.' }, { id: 'duel', label: 'Duel', hint: 'One on one. The gap between your guesses is damage.' }] as const} chosen={(id) => options.mode === id} onPick={(mode) => patch({ mode, rounds: mode === 'duel' ? 10 : 5 })} />
        {duel && (
          <label className="mt-4 flex flex-wrap items-center gap-3 font-semibold">Against
            <select value={opponent ?? ''} onChange={(e) => patch({ opponent: e.target.value })} className="field w-auto">
              {!opponents.length && <option value="">Nobody here yet</option>}
              {opponents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </Option>
      <Option label="Looking around" stack><Picks label="Looking around" items={(['moving', 'no-move', 'fixed'] as const).map((id) => ({ id, label: MOVEMENT[id], hint: { moving: 'Walk, turn and zoom.', 'no-move': 'Turn and zoom, but stay put.', fixed: 'One picture. That’s all you get.' }[id] }))} chosen={(id) => options.movement === id} onPick={(movement) => patch({ movement })} /></Option>
      <Option label="Seconds a round"><Segmented label="Seconds a round" values={[30, 60, 90, 120, 180]} value={options.seconds} onChange={(seconds) => patch({ seconds })} /></Option>
      {!duel && <Option label="Rounds"><Segmented label="Rounds" values={[3, 5, 10]} value={options.rounds} onChange={(rounds) => patch({ rounds })} /></Option>}
    </Lobby>
  )
}

export function GeoTable({
  party,
  selfId,
  act,
  onJoin,
  onLeave,
  onRematch,
  error,
  presentIds,
  starting = false,
}: {
  party: PartyState<GeoView>
  selfId?: string
  act: GeoAct
  onJoin: () => void
  onLeave: () => void
  onRematch: () => void | Promise<void>
  starting?: boolean
  error: string | null
  presentIds: string[]
}) {
  const v = party.view
  const [point, setPoint] = useState<Point | null>(v.mine)
  const [expanded, setExpanded] = useState(false)
  const [heading, setHeading] = useState(v.scene.heading)
  const [focus, setFocus] = useState<string | null>(null)
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pinSaved, setPinSaved] = useState(true)
  const [sceneReady, setSceneReady] = useState(false)
  const clock = useGeoClock(party)
  useGeoSound(v, clock, v.players.some((p) => p.id === (selfId ?? '')))
  const revision = useRef(v.revision)
  const pendingPin = useRef<{ point: Point; revision: number } | null>(null)
  const mine = selfId ?? ''
  const player = v.players.some((p) => p.id === mine)
  const locked = v.answered.includes(mine)
  const reveal = v.phase === 'reveal' || v.phase === 'over'
  const eligible = v.eligible.includes(mine)
  const identity = { token: v.token, round: v.round, attempt: v.attempt }
  const current = useRef({ v, act, identity })
  current.current = { v, act, identity }
  useEffect(() => {
    setPoint(v.mine)
    setExpanded(false)
    setFocus(null)
    setMessage(null)
    setHistoryIndex(-1)
    revision.current = v.revision
    pendingPin.current = null
    setPinSaved(true)
    setSceneReady(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.token, v.round, v.attempt])
  useEffect(() => {
    if (v.revision >= revision.current || locked) {
      setPoint(v.mine)
      revision.current = Math.max(revision.current, v.revision)
      setPinSaved(true)
      if (locked) pendingPin.current = null
    }
  }, [v.mine, v.revision, locked])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,button,[contenteditable]')) return
      if (e.key.toLowerCase() === 'm') {
        e.preventDefault()
        setExpanded((x) => !x)
      }
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const sendDraft = useCallback(async () => {
    const pin = pendingPin.current
    const state = current.current
    if (!pin || state.v.phase !== 'playing') return
    const reply = await state.act('draft', { ...state.identity, ...pin })
    if (
      current.current.identity.token !== state.identity.token ||
      current.current.identity.round !== state.identity.round ||
      current.current.identity.attempt !== state.identity.attempt
    )
      return
    if (!reply.error && pendingPin.current?.revision === pin.revision) {
      pendingPin.current = null
      setPinSaved(true)
    }
  }, [])
  useEffect(() => {
    const socket = getSocket()
    socket.on('connect', sendDraft)
    const retry = window.setInterval(() => {
      if (pendingPin.current) void sendDraft()
    }, 6000)
    return () => {
      socket.off('connect', sendDraft)
      clearInterval(retry)
    }
  }, [sendDraft])
  const onPin = (p: Point) => {
    if (!eligible || locked || v.phase !== 'playing') return
    sfx.pin()
    setPoint(p)
    setPinSaved(false)
    setMessage(null)
    revision.current += 1
    pendingPin.current = { point: p, revision: revision.current }
    void sendDraft()
  }
  const onReady = useCallback(() => {
    setSceneReady(true)
    const state = current.current
    if (!state.v.players.some((p) => p.id === mine) || !['loading', 'countdown'].includes(state.v.phase)) return
    void state.act('ready', state.identity)
  }, [mine])
  useEffect(() => {
    if (!sceneReady || !player || v.ready.includes(mine) || !['loading', 'countdown'].includes(v.phase)) return
    const retry = () => {
      const state = current.current
      void state.act('ready', state.identity)
    }
    retry()
    const timer = window.setInterval(retry, 5000)
    return () => window.clearInterval(timer)
  }, [sceneReady, player, mine, v.phase, v.ready])
  const guess = async () => {
    if (!point || busy) return
    setBusy(true)
    setMessage(null)
    const payload = { ...identity, point }
    let result = await act('guess', payload)
    if (result.error && /didn’t answer/.test(result.error)) result = await act('guess', payload)
    if (result.error) setMessage(result.error)
    else sfx.lock()
    setBusy(false)
  }
  const result = v.history[historyIndex >= 0 ? historyIndex : v.history.length - 1]
  const scores = [...v.players].sort((a, b) =>
    v.options.mode === 'duel'
      ? v.health[b.id] - v.health[a.id] || v.scores[b.id] - v.scores[a.id]
      : v.scores[b.id] - v.scores[a.id],
  )
  const tied =
    scores.length > 1 &&
    (v.options.mode === 'duel'
      ? v.health[scores[0].id] === v.health[scores[1].id] && v.scores[scores[0].id] === v.scores[scores[1].id]
      : v.scores[scores[0].id] === v.scores[scores[1].id])
  const takeover = player && v.host !== mine && !presentIds.includes(v.host)
  const seconds = Math.ceil(clock / 1000)
  const timer = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return (
    <section className={cn('geo-table', reveal && 'geo-revealing')} data-lenis-prevent>
      <GeoPanorama
        scene={v.scene}
        movement={v.options.movement}
        playing={v.phase === 'playing'}
        attempt={v.attempt}
        onReady={onReady}
        onHeading={setHeading}
      />
      <div className="geo-hud">
        <BackToGames className="geo-chip geo-round-button" />
        <span className="geo-chip">{v.phase === 'over' ? 'The end' : `${v.round + 1} of ${v.options.rounds}`}</span>
        {!reveal && <span className="geo-chip geo-compass" title="Which way you’re facing"><Navigation size={18} style={{ transform: `rotate(${-heading}deg)` }} /> N</span>}
        <span className="flex-1" />
        {v.phase !== 'over' && <span role="timer" className={cn('geo-chip geo-timer', seconds <= 15 && v.phase === 'playing' && 'urgent')} aria-label={v.deadline ? `${seconds} seconds ${reveal ? 'until the next one' : 'left'}` : 'Clock paused'}>{v.deadline ? timer : '0:00'}</span>}
        <SoundToggles />
        <span className="geo-end"><EndGame /></span>
      </div>
      {v.options.mode === 'duel' && !reveal && (
        <div className="geo-health">
          {v.players.map((p, i) => (
            <div key={p.id}>
              <span>
                {p.name}
                {p.id === mine ? ' (you)' : ''}
                <strong>{v.health[p.id].toLocaleString()}</strong>
              </span>
              <i>
                <b style={{ width: `${v.health[p.id] / 60}%`, background: COLORS[i] }} />
              </i>
            </div>
          ))}
        </div>
      )}
      {v.phase === 'countdown' && (
        <RoundIntro
          round={v.round + 1}
          of={v.options.rounds}
          seconds={seconds}
          label={v.options.mode === 'duel' ? 'Duel' : v.options.map === 'india' ? 'Somewhere in India' : 'Somewhere in the world'}
        />
      )}
      {(v.phase === 'loading' || v.phase === 'blocked') && (
        <div className="geo-loading-card" role="status">
          {v.phase !== 'blocked' && <Spinner size={44} />}
          <h2>
            {v.phase === 'blocked'
                ? 'That road didn’t load'
                : 'Finding a road'}
          </h2>
          <p>{v.error ?? `${v.ready.length} of ${v.players.length} views ready. The clock starts together.`}</p>
          {v.phase === 'blocked' && (v.host === mine || takeover) && (
            <div className="geo-inline-actions">
              <button className="btn" onClick={() => void act('retry', identity)}>
                Reload view
              </button>
              <button className="btn btn-blue" onClick={() => void act('replace', identity)}>
                Another location <ArrowRight size={15} />
              </button>
            </div>
          )}
          {takeover && (
            <button className="link" onClick={() => void act('take-host', identity)}>
              Take over host controls
            </button>
          )}
        </div>
      )}
      {!player && !reveal && (
        <div className="geo-spectator">
          <span>You’re watching this one.</span>
          {v.options.mode === 'classic' && (
            <button onClick={onJoin}>
              Join the next round <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
      {v.phase === 'playing' && player && !eligible && (
        <div className="geo-spectator">Your view missed the start. You’ll be back next round.</div>
      )}
      {!reveal && (
        <button className="geo-open-map" onClick={() => setExpanded(true)} aria-expanded={expanded}>
          <Map size={18} />
          <span>{locked ? 'Locked in' : point ? 'Move your pin' : 'Where are you?'}</span>
          <Maximize2 size={14} />
        </button>
      )}
      <aside
        className={cn('geo-map-panel', expanded && 'expanded', reveal && 'results')}
        aria-label={reveal ? 'Trip results' : 'Your guessing map'}
      >
        <div className="geo-map-heading">
          <span>
            {reveal ? (v.phase === 'over' ? 'Everywhere you went' : 'Where it was') : 'Where are you?'}
          </span>
          {!reveal && (
            <button aria-label={expanded ? 'Collapse map' : 'Expand map'} onClick={() => setExpanded((x) => !x)}>
              {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          )}
        </div>
        <div className="geo-map-surface">
          {v.phase === 'reveal' && result && player && (
            <DistancePill km={result.guesses[focus ?? mine]?.distance} round={result.round} />
          )}
          <GeoMapCanvas
            attempt={v.attempt}
            point={point}
            onPin={onPin}
            result={reveal ? result : undefined}
            players={v.players}
            focus={focus}
            map={v.options.map}
            disabled={locked || !eligible || v.phase !== 'playing'}
          />
        </div>
        {!reveal && (
          <div className="geo-map-footer">
            <span>
              {locked ? (
                <>
                  <Check size={18} /> Locked in. Waiting for the others.
                </>
              ) : point ? (
                pinSaved ? (
                  'Saved. It counts when time runs out.'
                ) : (
                  'Saving'
                )
              ) : (
                'Tap the map to drop a pin.'
              )}
            </span>
            <button
              className="btn btn-blue"
              disabled={!point || locked || !eligible || v.phase !== 'playing' || busy}
              onClick={() => void guess()}
            >
              {busy ? (
                <Spinner size={15} />
              ) : locked ? (
                <Check size={15} />
              ) : (
                <Navigation size={15} />
              )}
              {locked ? 'Locked in' : 'Guess'}
            </button>
          </div>
        )}
      </aside>
      {!reveal && v.phase === 'playing' && (
        <div className="geo-round-note">
          <span>{MOVEMENT[v.options.movement]}</span>
          <span>
            {v.answered.length} of {v.eligible.length} guessed
          </span>
        </div>
      )}
      {reveal && (
        <div className="geo-recap" data-lenis-prevent>
          <h2>{v.phase === 'over' ? (tied ? 'It’s a tie' : scores[0] ? `${scores[0].id === mine ? 'You win' : `${scores[0].name} wins`}` : 'The end') : (result?.location.label ?? 'Round over')}</h2>
          <p>
            {v.phase === 'over'
              ? v.history.length
                ? `${v.history.length} ${v.history.length === 1 ? 'place' : 'places'}${v.endedEarly ? ', and then it ended early' : ''}.`
                : 'No rounds were scored.'
              : v.options.mode === 'duel'
                ? `${result?.damage.toLocaleString()} damage, at ${result?.multiplier} times.`
                : null}
          </p>
          <div className="geo-score-list">
            {scores.map((p) => {
              const index = v.players.findIndex((x) => x.id === p.id)
              const guessResult = result?.guesses[p.id]
              return (
                <button
                  key={p.id}
                  className={cn('geo-score', focus === p.id && 'selected')}
                  onClick={() => setFocus(focus === p.id ? null : p.id)}
                  aria-pressed={focus === p.id}
                >
                  <span className="geo-player-dot" style={{ background: COLORS[index % COLORS.length] }}>
                    {index + 1}
                  </span>
                  <span className="geo-score-name">
                    <strong>
                      {p.name}
                      {p.id === mine && <small>you</small>}
                    </strong>
                    <span>{guessResult?.missed ? 'Missed the start' : formatDistance(guessResult?.distance)}</span>
                  </span>
                  <span className="geo-score-points">
                    <strong>
                      {v.phase === 'over'
                        ? (v.options.mode === 'duel' ? v.health[p.id] : v.scores[p.id]).toLocaleString()
                        : (
                          <CountUp value={guessResult?.points ?? 0} round={result?.round ?? v.round} mine={p.id === mine} km={guessResult?.distance} />
                        )}
                    </strong>
                    <small>
                      {v.phase === 'over'
                        ? v.options.mode === 'duel'
                          ? 'health'
                          : 'points'
                        : `${v.scores[p.id].toLocaleString()} in all`}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
          {v.phase === 'over' && v.history.length > 0 && (
            <div className="geo-stops" aria-label="Review each round">
              {v.history.map((r, i) => (
                <button
                  key={r.round}
                  aria-pressed={(historyIndex < 0 ? v.history.length - 1 : historyIndex) === i}
                  onClick={() => {
                    setHistoryIndex(i)
                    setFocus(null)
                  }}
                >
                  {i + 1}
                  <small>{formatDistance(r.guesses[mine]?.distance)}</small>
                </button>
              ))}
            </div>
          )}
          {v.phase === 'over' ? (
            <div className="geo-finish-actions">
              <button className="btn btn-blue" disabled={starting || !player} onClick={() => void onRematch()}>
                {starting ? <Spinner size={16} /> : <RotateCcw size={16} />}{' '}
                {starting ? 'Finding a road' : 'Play again'}
              </button>
              <button className="btn" onClick={onLeave}>
                Back to the games
              </button>
            </div>
          ) : (
            <button
              className="btn btn-blue"
              disabled={!player || v.nextReady.includes(mine)}
              onClick={() => void act('next', identity)}
            >
              {v.nextReady.includes(mine)
                ? 'Waiting for the others'
                : v.round + 1 >= v.options.rounds || (v.options.mode === 'duel' && Object.values(v.health).includes(0))
                  ? 'See who won'
                  : 'Next one'}
              <ArrowRight size={16} />
            </button>
          )}
          {takeover && (
            <button className="link" onClick={() => void act('take-host', identity)}>
              Take over host controls
            </button>
          )}
        </div>
      )}
      {(message || error) && (
        <div className="geo-toast" role="alert">
          <span>{message || error}</span>
          <button aria-label="Dismiss message" onClick={() => setMessage(null)}>
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  )
}
