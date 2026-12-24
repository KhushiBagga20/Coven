import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DropdownMenu } from 'radix-ui'
import { Armchair, MonitorSpeaker, MoreHorizontal, Pause, Play, Video, Volume2, VolumeX, Wifi } from 'lucide-react'

import { Spinner } from '@/components/mobius/Spinner'
import { menuBox, menuItem } from '@/features/dock/Dock'
import { BackToGames, EndGame } from '@/features/party/chrome'
import { remaining, type PartyState } from '@/features/party/useParty'
import type { useMeshCall } from '@/features/room-panel/useMeshCall'
import { characterFor, type Character } from '@/lib/characters'
import { cn, type CSSVars } from '@/lib/utils'
import { ArcContext, arcOf } from './arcs'
import { Skyline } from './art'
import { CaseFile } from './CaseFile'
import { NIGHT_ASK, ROLE_GUIDE } from './guide'
import { firstName } from './helpers'
import { Known, Notes, RoleHead } from './NotesDrawer'
import { publicOnly, useNotes } from './notes'
import { Newspaper, RoleCard, Subtitles } from './Pieces'
import { ActionBar, Say } from '@/features/play/Say'
import { Clock, RoundTrack, stepOf } from './Round'
import { Portrait, Seat, type Media } from './Seat'
import { RoleFacts, StoryPicture, Typed, storyTitle } from './Story'
import { SpeakAloud, Talk, type Channel } from './Talk'
import { ROLE_TITLE, isFamily, type MafiaView, type SeatView, type Winner } from './types'
import { canHear, useHearing } from './useHearing'
import { useNarrator } from './useNarrator'
import { useNoirSound } from './useNoirSound'
import './noir.css'

type Call = ReturnType<typeof useMeshCall>
type Move = (action: string, payload?: Record<string, unknown>) => Promise<{ ok?: boolean; error?: string }>

type Person = { id: string; name: string; character?: Character }

const DEFENCE_MS = 25_000

function useStored(key: string, initial: boolean) {
  const [on, setOn] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : raw === 'on'
    } catch {
      return initial
    }
  })
  const flip = useCallback(() => {
    setOn((was) => {
      try {
        localStorage.setItem(key, was ? 'off' : 'on')
      } catch {
        /* Not remembered. */
      }
      return !was
    })
  }, [key])
  return [on, flip] as const
}

/**
 * The game, at the table.
 *
 * Every part of the round is the same screen: one headline that says what to
 * do, one button that does it, the people, and the talk beside them. Choosing
 * somebody is always done on the people themselves, day or night.
 *
 * Three layouts from one game. Online, a seat is live video from the room's
 * own call. At a real table each phone is private and silent. And any device
 * can become the town square: public things only, read aloud, safe to put in
 * the middle where everyone can see it.
 */
export function MafiaTable({
  party,
  selfId,
  act,
  call,
  people,
  onLeave,
  onPlayAgain,
  onJoin,
  error,
}: {
  party: PartyState<MafiaView>
  selfId: string | undefined
  act: Move
  call: Call | null
  people: Person[]
  onLeave: () => void
  onPlayAgain: () => void
  /** Take a seat in this game, for someone watching it. */
  onJoin?: () => void
  /** A move the game refused, said out loud rather than swallowed. */
  error?: string | null
}) {
  const full = party.view
  const arc = arcOf(full.arc)
  /*
   * The town square is a choice for this game, not this device for ever. It
   * used to be remembered for good — so anyone who once put a phone in the
   * middle of a table opened every later game on it as a spectator, with no
   * cards and no votes. Kept for the session, so a reload doesn't undo it.
   */
  const [squareGame, setSquareGame] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('huddle.mafiaSquareGame')
    } catch {
      return null
    }
  })
  const squareHere = squareGame === full.game
  const toggleSquare = useCallback(() => {
    const next = squareHere ? null : full.game
    setSquareGame(next)
    try {
      if (next) sessionStorage.setItem('huddle.mafiaSquareGame', next)
      else sessionStorage.removeItem('huddle.mafiaSquareGame')
    } catch {
      /* Not remembered across a reload; still applies now. */
    }
  }, [squareHere, full.game])
  const square = !full.me || squareHere
  /* A shared screen never shows a private thing — not even its owner's. */
  const view = useMemo(() => (square ? publicOnly(full) : full), [square, full])
  const me = view.me
  const phase = view.phase
  const isHost = selfId === view.host || (!!full.me && !people.some((p) => p.id === view.host))
  const presence = full.players.find((p) => p.id === selfId)?.presence ?? 'online'
  const layout: 'seats' | 'pocket' | 'square' = square ? 'square' : presence === 'table' ? 'pocket' : 'seats'
  const mood: 'night' | 'day' = phase === 'night' || phase === 'deal' || phase === 'prologue' ? 'night' : 'day'
  /* AI players get a face from the same cast as everyone else, steady for the whole game. */
  const character = (id: string) => people.find((p) => p.id === id)?.character ?? (id.startsWith('ai-') ? characterFor(`${full.game}-${id}`) : undefined)

  /* The clock. */
  const [left, setLeft] = useState(() => remaining(party, view.deadline))
  useEffect(() => {
    const update = () => setLeft(view.paused ?? remaining(party, view.deadline))
    update()
    const timer = window.setInterval(update, 250)
    return () => window.clearInterval(timer)
  }, [party, view.deadline, view.paused])
  const total = useMemo(() => {
    if (phase === 'night') return view.options.nightSeconds * 1000 + 5000
    if (phase === 'day') return view.round === 0 ? 45_000 : view.options.daySeconds * 1000
    if (phase === 'vote' || phase === 'judgement') return view.options.voteSeconds * 1000
    if (phase === 'defence') return DEFENCE_MS
    return 0
  }, [phase, view.round, view.options])
  /* The reading phases have no fixed length: their clock empties from whatever time they began with. */
  const [began, setBegan] = useState({ key: '', ms: 0 })
  const phaseKey = `${view.game}-${phase}-${view.round}-${view.story?.at ?? ''}`
  if (began.key !== phaseKey || left > began.ms) setBegan({ key: phaseKey, ms: began.key !== phaseKey ? left : Math.max(began.ms, left) })
  const reading = phase === 'dawn' || phase === 'verdict' || phase === 'deal' || phase === 'prologue'
  const clockTotal = total || (reading ? began.ms : 0)

  /* Sound. Pocket phones at a table stay silent — the town square does the talking. */
  const [soundOn, toggleSound] = useStored('huddle.mafiaSound', true)
  /*
   * Pocket phones at a table stay silent — except the host's. A table where
   * everyone chose "together" and nobody set up a town square used to have no
   * narrator at all; one phone reading the story aloud is what the room needs.
   */
  const narrates = soundOn && (layout !== 'pocket' || isHost)
  const { sting } = useNoirSound(phase === 'over' ? 'quiet' : mood === 'night' ? 'night' : 'day', narrates)
  useNarrator(view.narration, { enabled: narrates, volume: 1, paused: view.paused !== null })
  const lastPhase = useRef(phase)
  useEffect(() => {
    if (phase === lastPhase.current) return
    lastPhase.current = phase
    if (phase === 'dawn') sting('dawn')
    if (phase === 'verdict') sting('verdict')
    if (phase === 'deal') sting('deal')
  }, [phase, sting])
  const tick = useCallback(() => sting('tick'), [sting])

  /*
   * Eyes closed means mics closed: on the call, your microphone mutes at
   * nightfall and comes back at dawn, so nobody hears the Family plotting.
   * The dead are muted for good — ghosts keep quiet.
   */
  const onCall = call?.status === 'live'
  const myself = full.me
  const lockMic = phase !== 'over' && presence === 'online' && !!myself &&
    (phase === 'night' || !myself.alive || (phase === 'defence' && view.accused !== myself.id))
  const setGameMuted = call?.setGameMuted
  useEffect(() => {
    setGameMuted?.(lockMic)
    return () => setGameMuted?.(false)
  }, [setGameMuted, lockMic])

  /* Who is on the call, by player. */
  const media = (id: string): Media => {
    if (!call || call.status !== 'live') return { stream: null, cameraOff: true, muted: true, onCall: false }
    if (id === selfId) return { stream: call.localStream, cameraOff: call.cameraOff, muted: call.muted, onCall: true }
    const peer = call.peers.find((p) => p.userId === id)
    return peer ? { stream: peer.stream, cameraOff: peer.cameraOff, muted: peer.muted, onCall: true } : { stream: null, cameraOff: true, muted: true, onCall: false }
  }

  const { notes, cycle } = useNotes(view.game)

  /* ── who can be chosen right now ────────────────────────────────────── */

  const seatById = (id: string | null | undefined) => view.players.find((p) => p.id === id)
  const nameOf = (id: string | null | undefined) => (id && id === me?.id ? 'yourself' : firstName(seatById(id)))
  const voices = (id: string) => ({ name: id === selfId ? 'You' : firstName(seatById(id)), character: character(id) })
  const alive = view.players.filter((p) => p.alive)
  const paused = view.paused !== null
  const acting = !!me && me.alive && !paused
  const ghost = !!me && !me.alive && phase !== 'over'
  const accused = seatById(view.accused)
  const iAmAccused = !!me && view.accused === me.id
  const trial = phase === 'defence' || phase === 'judgement'
  const talking = phase === 'day' || phase === 'vote' || trial
  const hasBots = view.players.some((p) => p.bot)
  const canSpeak = talking && acting && (phase !== 'defence' || iAmAccused)
  const canChoose = (p: SeatView) => {
    if (!acting || !me || !p.alive) return false
    if (phase === 'vote') return p.id !== me.id
    if (phase !== 'night') return false
    if (isFamily(me.role)) return !isFamily(p.role)
    if (me.role === 'doctor') return p.id !== me.lastProtected && !(p.id === me.id && me.selfSaveUsed)
    return p.id !== me.id
  }
  const myVote = selfId && phase === 'vote' ? view.votes[selfId] : undefined
  const ask = me ? NIGHT_ASK[me.role] : null

  /* ── talk ───────────────────────────────────────────────────────────── */

  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const setDraft = (id: string) => (update: (current: string) => string) => setDrafts((all) => ({ ...all, [id]: update(all[id] ?? '') }))
  const input = useRef<HTMLInputElement>(null)
  const serverNow = party.serverTime + (Date.now() - party.receivedAt)
  const last = view.talk.at(-1)
  const lastToSpeak = last && talking && serverNow - last.at < 6000 ? last.by : null

  const [hearOn, toggleHear] = useStored('huddle.mafiaHear', false)
  const mutedNow = presence === 'online' && call?.status === 'live' && call.muted
  const hearing = useHearing(
    hearOn && hasBots && canSpeak && !mutedNow && layout !== 'square',
    useCallback((text: string) => act('say', { text, heard: true }), [act]),
  )

  /* Not during the story or the deal: a chat box appearing would tell the whole room what your card says. */
  const whispering = !!me?.alive && isFamily(me.role) && !['over', 'deal', 'prologue'].includes(phase)
  const channels: Channel[] = layout === 'square' ? [] : [
    ...(talking ? [{
      id: 'table' as const,
      name: 'Table talk',
      lines: view.talk,
      thinking: view.thinking.filter((id) => seatById(id)?.alive),
      empty: phase === 'defence' ? 'The accused has the floor.' : view.round === 0 ? 'Nobody has said anything yet. Ask someone where they were tonight.' : 'Nobody has said anything yet.',
      placeholder: 'Say something',
      onSend: canSpeak ? (text: string) => act('say', { text }) : null,
      draft: drafts.table ?? '',
      setDraft: setDraft('table'),
      foot: hasBots && canHear && canSpeak ? <SpeakAloud on={hearOn} toggle={toggleHear} listening={hearing.listening} denied={hearing.denied} muted={!!mutedNow} /> : null,
    }] : []),
    ...(whispering ? [{
      id: 'family' as const,
      name: 'The Family',
      lines: view.whispers,
      empty: 'Only the Family can read this.',
      placeholder: 'Whisper to the Family',
      onSend: (text: string) => act('whisper', { text }),
      draft: drafts.family ?? '',
      setDraft: setDraft('family'),
    }] : []),
    ...(ghost ? [{
      id: 'ghosts' as const,
      name: 'The dead',
      lines: view.ghosts,
      empty: 'Only people who are out can read this.',
      placeholder: 'Whisper to the dead',
      onSend: (text: string) => act('ghost', { text }),
      draft: drafts.ghosts ?? '',
      setDraft: setDraft('ghosts'),
    }] : []),
  ]

  /* ── the headline, and the button that goes with it ─────────────────── */

  const victim = seatById(view.dawn?.victim)
  const tried = seatById(view.verdict?.target)
  const neededReady = Math.floor(alive.filter((p) => p.bot || people.some((person) => person.id === p.id)).length / 2) + 1
  const read = !!me && view.next.includes(me.id)
  const next = (label: string) => me && <Go on={read} disabled={paused} onClick={() => act('next')}>{read ? 'Waiting for the others' : label}</Go>

  const say = ((): { title: string; line?: ReactNode; action?: ReactNode; status?: ReactNode } => {
    if (paused && phase !== 'over') return { title: 'Paused', line: 'Everything you’ve chosen is safe.', action: isHost && <Go onClick={() => act('resume')}>Carry on</Go> }
    switch (phase) {
      case 'prologue': {
        if (!view.story) return { title: arc.heading }
        const { key, at, of } = view.story
        return {
          title: storyTitle(key, arc),
          line: <Typed id={`${view.game}-${key}`} text={view.narration?.text ?? ''} />,
          action: (
            <div className="flex gap-1.5">
              {isHost && <button type="button" onClick={() => act('skip')} className="btn btn-quiet min-h-12">Skip</button>}
              {me && <Go on={read} disabled={read} onClick={() => act('next')}>{read ? 'Waiting' : at === of - 1 ? 'Deal the cards' : 'Next'}</Go>}
            </div>
          ),
          status: `Page ${at + 1} of ${of}`,
        }
      }
      case 'deal':
        if (!me) return { title: 'The cards are dealt', line: 'Everybody is looking at their own. Night is next.' }
        if (!me.seen) return { title: 'Here’s your card', line: presence === 'table' ? 'Hold it to look, and don’t let anyone see.' : 'Turn it over, and don’t tell anyone what it says.' }
        if (presence === 'table') return { title: 'Remember who you are', line: 'Then put your phone down like nothing happened.', action: next('I’m ready') }
        return { title: ROLE_GUIDE[me.role].you, line: 'Keep it to yourself.', action: next('I’m ready') }
      case 'hush':
        return view.after === 'dawn' ? { title: 'Morning is coming' } : { title: 'Counting the votes' }
      case 'dawn':
        return {
          title: victim ? (victim.id === me?.id ? 'You were killed' : `${firstName(victim)} is dead`) : 'Nobody died',
          line: victim?.id === me?.id ? 'The Family came for you in the night. You can still watch, and guess who wins.' : victim ? 'The Family came in the night.' : view.dawn?.saved ? 'The Family came for someone, and the Doctor got there first.' : 'A quiet night.',
          action: me?.alive && next('Continue'),
        }
      case 'verdict': {
        if (!tried) return { title: 'No trial today', line: 'The town couldn’t agree on a name.', action: me?.alive && next('Continue') }
        const { hanged, guilty, innocent, role, jester } = view.verdict!
        const who = tried.id === me?.id ? 'You' : firstName(tried)
        const was = who === 'You' ? 'were' : 'was'
        if (!hanged) return { title: who === 'You' ? 'You walk free' : `${who} walks free`, line: guilty === innocent ? `The vote was ${innocent} to ${guilty}, and a tie goes to the accused.` : `The town voted ${innocent} to ${guilty} for innocent.`, action: me?.alive && next('Continue') }
        return {
          title: jester ? `${who} ${was} the Jester` : !role ? `${who} ${who === 'You' ? 'are' : 'is'} out` : isFamily(role) ? `${who} ${was} in the Family` : `${who} ${was} innocent`,
          line: `Voted out, ${guilty} to ${innocent}.${jester ? ' That was the plan all along.' : !role ? ' Nobody will know who they were until the end.' : ''}`,
          action: me?.alive && next('Continue'),
        }
      }
      default:
    }

    /* From here on it's the table itself. */
    const waiting = phase === 'night' ? `${view.night?.chosen ?? 0} of ${view.night?.of ?? 0} have chosen` : phase === 'day' ? `${Math.min(view.ready.length, neededReady)} of ${neededReady} ready` : phase === 'vote' ? `${Object.keys(view.votes).length} of ${alive.length} have voted` : phase === 'judgement' ? `${view.judgement?.done ?? 0} of ${view.judgement?.of ?? 0} have decided` : ''
    const name = firstName(accused)
    const plain: Partial<Record<typeof phase, string>> = { night: 'The town is asleep', day: view.round === 0 ? 'Meet the table' : 'Who’s lying?', vote: 'Who goes on trial?', defence: `${name} is on trial`, judgement: `Is ${name} guilty?` }
    const title = plain[phase] ?? ''

    if (ghost && me) return { title, line: 'You’re out, so you can see every card. Who do you think wins?', action: <Predict value={me.prediction} onPredict={(winner) => act('predict', { winner })} jester={view.options.jester} />, status: waiting }
    if (!me || !ask) return { title, line: phase === 'night' ? 'Everyone is choosing in secret.' : phase === 'defence' ? 'They have the floor.' : undefined, status: waiting }

    if (phase === 'night') return { title: ask.title, line: me.pick ? `${ask.chose(nameOf(me.pick))} You can change your mind until morning.` : ask.line, status: waiting }
    if (phase === 'day') {
      const ready = view.ready.includes(me.id)
      const action = <Go on={ready} onClick={() => act('ready')}>{ready ? 'Wait, not yet' : view.round === 0 ? 'Ready for night' : 'Ready to vote'}</Go>
      if (view.round === 0) return { title, line: 'Nobody can die yet. Ask people where they were tonight.', action, status: waiting }
      return { title, line: 'Tap someone to ask them something, then call the vote.', action, status: waiting }
    }
    if (phase === 'vote') return {
      title,
      line: myVote === undefined ? 'Tap whoever you suspect. The most named goes on trial.' : myVote === null ? 'You named no one. You can still change your mind.' : `You named ${nameOf(myVote)}. You can still change your mind.`,
      action: <button type="button" aria-pressed={myVote === null} onClick={() => act('vote', { target: null })} className="choice min-h-12 px-5">Name no one</button>,
      status: waiting,
    }
    if (phase === 'defence') return iAmAccused
      ? { title: 'You’re on trial', line: 'Tell them why it isn’t you. They vote next.', action: <Go onClick={() => act('done')}>I’ve said enough</Go> }
      : { title, line: 'Hear them out. You vote on them next.' }
    if (iAmAccused) return { title: 'The town is deciding', line: 'A tie, and you walk free.', status: waiting }
    return {
      title,
      line: me.judged === null ? 'Guilty, and they’re out of the game. A tie, and they walk free.' : `You said ${me.judged ? 'guilty' : 'innocent'}. You can still change your mind.`,
      action: (
        <div className="flex gap-2">
          <button type="button" aria-pressed={me.judged === true} onClick={() => act('judge', { guilty: true })} className="choice min-h-12 px-5 aria-pressed:bg-hearts aria-pressed:text-bone">Guilty</button>
          <button type="button" aria-pressed={me.judged === false} onClick={() => act('judge', { guilty: false })} className="choice min-h-12 px-5">Innocent</button>
        </div>
      ),
      status: waiting,
    }
  })()

  /* ── the people ─────────────────────────────────────────────────────── */

  const showWall = phase === 'night' || talking
  /*
   * At a real table a phone lying face-up can be read by the person beside
   * you, so it shows only what everybody already knows: no Family labels,
   * not even your own card. That stays in your notes.
   */
  const wallPlayers = layout === 'pocket' ? publicOnly(full).players : view.players
  const choosing = view.players.some(canChoose)
  const n = view.players.length
  const seatLine = (seat: SeatView): [line: ReactNode, alarm?: boolean] => {
    if (!seat.alive) {
      const how = seat.died?.how === 'voted' ? 'voted out' : 'killed'
      return [seat.role ? <>{ROLE_TITLE[seat.role]}<span className="max-xl:hidden">, {how}</span></> : how[0]!.toUpperCase() + how.slice(1)]
    }
    if (trial && seat.id === view.accused) return ['On trial', true]
    if (phase === 'night' && layout !== 'pocket' && ask && me?.pick === seat.id) return [ask.picked, true]
    if (phase === 'vote' && myVote === seat.id) return ['Your vote', true]
    if (seat.role && isFamily(seat.role)) return [<Fits key="role" short={ROLE_TITLE[seat.role].replace(/^The /, '')}>{ROLE_TITLE[seat.role]}</Fits>, true]
    if (seat.role) return [<Fits key="role" short={ROLE_TITLE[seat.role].replace(/^The /, '')}>{ROLE_TITLE[seat.role]}</Fits>]
    if (phase === 'night' && me?.role === 'doctor' && me.lastProtected === seat.id) return [<Fits key="last" short="Last night">Protected last night</Fits>]
    if (phase === 'day' && layout !== 'pocket' && me?.hunch?.target === seat.id) return [<Fits key="hunch" short="Hunch">Your hunch last night</Fits>]
    if (seat.bot) return ['AI player']
    if (seat.presence === 'table') return ['At the table']
    return [onCall && !media(seat.id).onCall ? 'Not on the call' : '']
  }
  const askThem = (seat: SeatView) => {
    setDraft('table')((current) => (current.trim() ? current : `${firstName(seat)}, `))
    input.current?.focus()
  }
  const wall = (
    <div
      style={{ '--few': choosing ? (n <= 4 ? 2 : n <= 9 ? 3 : 4) : 4, '--cols': n <= 4 ? 4 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6, maxWidth: `${(n <= 4 ? 4 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : 6) * (layout === 'square' ? 15 : 13)}rem` } as CSSVars}
      className="grid grid-cols-[repeat(var(--few),minmax(0,1fr))] gap-2 pt-2 sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))] sm:gap-3.5"
    >
      {wallPlayers.map((seat) => {
        const pickable = canChoose(seat)
        const askable = phase === 'day' && canSpeak && seat.alive && seat.id !== me?.id && layout === 'seats'
        const [line, alarm] = seatLine(seat)
        const picked = phase === 'night' ? me?.pick === seat.id : phase === 'vote' ? myVote === seat.id : trial && seat.id === view.accused
        return (
          <Seat
            key={seat.id}
            seat={seat}
            you={seat.id === selfId && layout !== 'square'}
            character={character(seat.id)}
            media={media(seat.id)}
            asleep={phase === 'night'}
            line={line}
            alarm={alarm}
            done={phase === 'day' && view.ready.includes(seat.id) ? 'Ready' : phase === 'vote' && view.votes[seat.id] !== undefined ? 'Voted' : null}
            onPick={pickable ? () => act(phase === 'night' ? 'pick' : 'vote', { target: seat.id }) : askable ? () => askThem(seat) : undefined}
            pickLabel={phase === 'night' ? ask?.pick : phase === 'vote' ? 'Name' : 'Ask'}
            picked={picked}
            dim={(choosing && !pickable) || (trial && seat.id !== view.accused) || (phase === 'night' && !acting)}
            votes={phase === 'vote' || trial ? Object.keys(view.votes).filter((id) => view.votes[id] === seat.id) : phase === 'night' && layout === 'seats' ? view.night?.family?.filter((f) => f.pick === seat.id).map((f) => f.id) : undefined}
            voices={voices}
            talking={lastToSpeak === seat.id}
            shape={n > 4 ? 'square' : choosing ? 'wide' : 'tall'}
          />
        )
      })}
    </div>
  )

  /* ── everything that isn't the table: the deal, the paper, the verdict ── */

  const found = me?.role === 'detective' && phase === 'dawn' ? me.files.find((f) => f.round === view.round) : undefined
  const scene = (
    <AnimatePresence mode="wait">
      {phase === 'prologue' && view.story && (
        <motion.div key={view.story.key} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="px-1 pt-1">
          <StoryPicture page={view.story.key} view={view} selfId={selfId} character={character} />
        </motion.div>
      )}
      {phase === 'deal' && me && (
        <motion.div key="deal" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-10">
          <RoleCard role={me.role} title={me.title} hold={presence === 'table'} onSeen={() => act('seen')} disabled={paused} className={me.seen && presence !== 'table' ? 'max-sm:w-32' : undefined} />
          {/* Only once the card is turned: before that, it would give the card away. */}
          {me.seen && presence !== 'table' && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 }} className="w-full max-w-lg text-[1.05rem]">
              <RoleFacts role={me.role} />
              {isFamily(me.role) && <Known view={view} me={me} />}
            </motion.div>
          )}
        </motion.div>
      )}
      {phase === 'hush' && <motion.div key="hush" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid flex-1 place-items-center py-16"><Spinner aria-hidden className="size-32" /></motion.div>}
      {phase === 'dawn' && (
        <motion.div key={`dawn-${view.round}`} exit={{ opacity: 0 }} className="flex flex-wrap items-start gap-x-10 gap-y-7 px-1 pt-3">
          <Newspaper
            round={view.round}
            headline={view.narration?.headline ?? (victim ? `${firstName(victim)} found dead` : 'A night without blood')}
            story={view.narration?.text ?? ''}
            photo={victim ? <Portrait name={victim.name} character={character(victim.id)} className="aspect-square w-full rounded-[0.7rem]" /> : undefined}
          />
          {found && (
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1 }} className="panel w-full max-w-xs p-5">
              <p className="text-mist">What you found out</p>
              <div className="mt-3 flex items-center gap-3">
                <Portrait {...voices(found.target)} className="size-12 rounded-[0.8rem]" />
                <div><p className="title title-s">{nameOf(found.target)}</p><p className={cn('mt-0.5', found.family ? 'font-semibold text-signal-bright' : 'text-mist')}>{found.family ? 'In the Family' : 'Looks innocent'}</p></div>
              </div>
              <p className="mt-3 text-[0.95rem] text-dusk">Only you know. It’s in your notes.{!found.family && view.options.godfather && n >= 7 && ' The Godfather looks innocent too.'}</p>
            </motion.div>
          )}
        </motion.div>
      )}
      {phase === 'verdict' && tried && (
        <motion.div key={`verdict-${view.round}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-4 pt-3 sm:gap-6">
          <div className={cn('aspect-[5/7] w-36 rounded-[1.1rem] bg-bone p-1.5 sm:w-52', view.verdict?.hanged && 'grayscale')}><Portrait {...voices(tried.id)} className="size-full rounded-[0.75rem]" /></div>
          {view.verdict?.role && <RoleCard role={view.verdict.role} title={ROLE_TITLE[view.verdict.role]} shown className="!w-36 sm:!w-52" />}
        </motion.div>
      )}
    </AnimatePresence>
  )

  /* ── the frame ──────────────────────────────────────────────────────── */

  const roleHere = acting && !!me && phase === 'night' && layout === 'seats' && me.seen
  const unseen = !!me?.alive && !me.seen && (phase === 'night' || phase === 'day')
  const side = (channels.length > 0 || roleHere || unseen) && layout !== 'square'
  const where = phase === 'over' || phase === 'prologue' || view.round === 0 ? arc.heading.split(',')[0] : `${mood === 'night' ? 'Night' : 'Day'} ${view.round}`
  const timed = clockTotal > 0 && left > 0 && !paused && phase !== 'over'
  const micNote = onCall && lockMic ? (phase === 'night' ? 'Your mic is off until morning.' : !myself?.alive ? 'Your mic is off now that you’re out.' : 'Your mic is off while they speak.') : null

  return (
    <ArcContext.Provider value={arc}>
      <div className="noir noir-room relative isolate flex h-full min-h-0 w-full flex-col overflow-clip pb-[calc(var(--tabs)+var(--song,0rem))]" data-mood={mood} data-arc={arc.id}>
        <div className="noir-rain" data-on={mood === 'night'} aria-hidden />
        {/* The rooftops stand on the dock, and the dark goes on below them. */}
        {mood === 'night' && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 text-[var(--noir-skyline)]"><Skyline arc={arc.id} className="block h-40 w-full" /><div className="-mt-px h-(--tabs) bg-[var(--noir-skyline)]" /></div>}

        <div className="sheet relative z-20 grid min-h-18 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@media(max-height:520px)]:min-h-12 [@media(max-height:520px)]:py-0">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BackToGames />
            <div className="min-w-0">
              <p className="truncate font-semibold tabular-nums">{where}{!me && phase !== 'over' && <span className="font-normal text-mist">{full.me ? ', public screen' : ', watching'}</span>}</p>
              {stepOf(view) >= 0 && <RoundTrack at={stepOf(view)} small />}
            </div>
          </div>
          {stepOf(view) >= 0 ? <RoundTrack at={stepOf(view)} /> : <span className="max-lg:hidden" />}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
            {/* Only one of the two clocks ticks out loud. */}
            {timed && <span className="mr-3 max-sm:hidden"><Clock left={left} onTick={total > 0 ? tick : undefined} /></span>}
            {phase !== 'prologue' && phase !== 'over' && <Notes view={view} character={character} notes={notes} onNote={cycle} />}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger aria-label="More" title="More" className="btn btn-icon btn-quiet size-10 min-h-10"><MoreHorizontal aria-hidden className="size-5" /></DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={8} className={menuBox}>
                  <Item icon={soundOn ? VolumeX : Volume2} onSelect={toggleSound}>{soundOn ? 'Mute the narrator' : 'Unmute the narrator'}</Item>
                  {isHost && phase !== 'over' && <Item icon={paused ? Play : Pause} onSelect={() => act(paused ? 'resume' : 'pause')}>{paused ? 'Carry on' : 'Pause the game'}</Item>}
                  {full.me && phase !== 'over' && <Item icon={presence === 'online' ? Armchair : Wifi} onSelect={() => act('presence', { mode: presence === 'online' ? 'table' : 'online' })}>{presence === 'online' ? 'I’m sitting at the table' : 'I’m playing online'}</Item>}
                  {full.me && phase !== 'over' && <Item icon={MonitorSpeaker} onSelect={toggleSquare}>{squareHere ? 'Back to my own screen' : 'Put this screen in the middle'}</Item>}
                  {layout === 'seats' && !onCall && call && <Item icon={Video} onSelect={() => void call.join()}>Join the room call</Item>}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <EndGame />
          </div>
        </div>

        {/* Dealt out by a dropped connection, or just arrived: say so, and offer the seat. */}
        {!full.me && phase !== 'over' && (
          <div className="sheet relative z-20 shrink-0">
            <div className="panel flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3">
              <p>{full.joinable ? 'You’re watching. There’s still a seat if you want it.' : 'You’re watching this one. You’ll be dealt into the next.'}</p>
              {full.joinable && onJoin && <Go onClick={onJoin}>Join this game</Go>}
            </div>
          </div>
        )}

        <div data-lenis-prevent className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          {phase === 'over' ? (
            <div className="sheet"><CaseFile view={full} selfId={selfId} character={character} isHost={isHost} onPlayAgain={onPlayAgain} onLeave={onLeave} onBluff={(target) => act('bluff', { target })} /></div>
          ) : (
            <div className={cn('sheet grid min-h-full content-start gap-x-10 gap-y-6 pb-5 pt-2 sm:pt-5', side && 'lg:h-full lg:grid-cols-[minmax(0,1fr)_22rem] lg:content-stretch xl:grid-cols-[minmax(0,1fr)_25rem]')}>
              <div className="flex min-w-0 flex-col gap-5 sm:gap-7">
                <Say {...say} clock={timed && <Clock left={left} />} line={say.line || micNote ? <>{say.line}{micNote && <span className="block text-dusk">{micNote}</span>}</> : undefined} />
                {/* Beside the talk, their defence is already the last thing said. */}
                {trial && accused && view.plea && (
                  <motion.blockquote key={view.plea} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex max-w-2xl items-start gap-4 rounded-[1.1rem] bg-bone p-4 text-press sm:p-5', side && 'lg:hidden')}>
                    <Portrait {...voices(accused.id)} className="size-11 shrink-0 rounded-[0.75rem]" />
                    <p className="text-[1.1rem] leading-snug">“{view.plea}”</p>
                  </motion.blockquote>
                )}
                {showWall ? wall : scene}
              </div>
              {side && (
                <aside className="flex min-h-0 min-w-0 flex-col gap-4">
                  {unseen && me && (
                    <div className="panel flex items-center gap-4 p-4">
                      <RoleCard role={me.role} title={me.title} hold={presence === 'table'} disabled={paused} onSeen={() => act('seen')} className="!w-24 shrink-0" />
                      <p className="leading-snug">You haven’t looked at your card yet.</p>
                    </div>
                  )}
                  {roleHere && me && (
                    <div className="panel shrink-0 p-4 sm:p-5">
                      <RoleHead me={me} />
                      <p className="mt-3.5 leading-snug text-mist">{ROLE_GUIDE[me.role].night}</p>
                      <Known view={view} me={me} />
                    </div>
                  )}
                  {channels.length > 0 && <Talk channels={channels} who={voices} selfId={selfId} input={input} className={cn('h-[21rem] lg:h-auto lg:flex-1', phase === 'night' && 'lg:max-h-[24rem]')} />}
                </aside>
              )}
            </div>
          )}
        </div>

        {/* The narrator, in subtitles: under the people on a computer, so the talk beside them keeps its height. */}
        {!['over', 'dawn', 'verdict', 'prologue'].includes(phase) && view.narration && <div className={cn('pointer-events-none relative z-10 shrink-0 lg:absolute lg:inset-x-0 lg:bottom-[calc(var(--tabs)+var(--song,0rem))]', side && 'lg:right-[26rem]')}><Subtitles id={view.narration.id} text={view.narration.text} /></div>}

        {error && <p role="alert" className="relative z-20 mx-auto mb-2 rounded-[0.8rem] bg-hearts px-4 py-2 text-center font-semibold text-bone">{error}</p>}
        {phase !== 'over' && <ActionBar action={say.action} status={say.status} />}
      </div>
    </ArcContext.Provider>
  )
}

/** The same thing in fewer words, where a card is small. */
function Fits({ short, children }: { short: string; children: ReactNode }) {
  return <><span className="sm:hidden">{short}</span><span className="max-sm:hidden">{children}</span></>
}

/* ── pieces used only here ───────────────────────────────────────────── */

function Item({ icon: Icon, onSelect, children }: { icon: typeof Play; onSelect: () => void; children: ReactNode }) {
  return <DropdownMenu.Item onSelect={onSelect} className={menuItem}><Icon aria-hidden className="size-4.5 shrink-0 text-mist" />{children}</DropdownMenu.Item>
}

/** The one red button. Once it's pressed it goes quiet, and says what it's waiting for. */
function Go({ on, disabled, onClick, children }: { on?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} className={cn('btn min-h-12 px-5', !on && 'btn-main')}>{children}</button>
}

/** Somebody who's out calls the ending. */
function Predict({ value, onPredict, jester }: { value: Winner | null; onPredict: (winner: Winner) => void; jester: boolean }) {
  const choices: [Winner, string][] = [['town', 'The town'], ['family', 'The Family'], ...(jester ? [['jester', 'The Jester'] as [Winner, string]] : [])]
  return <div role="group" aria-label="Who wins?" className="flex flex-wrap justify-end gap-2">{choices.map(([id, label]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPredict(id)} className="choice">{label}</button>)}</div>
}
