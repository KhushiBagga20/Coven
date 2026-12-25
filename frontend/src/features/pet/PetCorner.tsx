import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Minus } from 'lucide-react'

import { useMusic } from '@/features/music/MusicContext'
import { LivePet } from '@/features/pet/LivePet'
import { PetFeelings } from '@/features/pet/PetFeelings'
import { PetArt } from '@/features/pet/PetArt'
import { PetHome } from '@/features/pet/PetHome'
import { Egg } from '@/features/pet/things'
import { playSqueaky, useMimic } from '@/features/pet/useMimic'
import { usePet } from '@/features/pet/usePet'
import type { Pet } from '@/features/pet/types'
import { petCue, petWatching, usePetCues, usePetScene, type PetCue } from '@/features/pet/petCues'
import { PetSuggestion } from '@/features/pet/PetSuggestion'
import { useDodge } from '@/features/pet/useDodge'
import type { PetSuggestion as Suggestion, SuggestAction, SuggestMoment } from '@/features/pet/usePet'
import type { ChatMessage } from '@/features/room-panel/useChat'
import { cn } from '@/lib/utils'

/**
 * The room's pet, sitting in the corner of the room.
 *
 * Always there, always reacting — to you, to whoever else is in the room, to
 * the pointer moving past it. Tap it to stroke it; press its name to feed it,
 * play, or turn the microphone on and have it repeat you. A space without one
 * has an egg sitting there instead, which is how you adopt.
 */

const MOOD_LINE: Record<Pet['mood'], string> = {
  hungry: 'hungry',
  sad: 'lonely',
  happy: 'happy',
  okay: 'doing fine',
}

/** Where the companion sits in each activity, clear of that activity's own controls. */
const COMPANION_SPOT: Record<string, string> = {
  watch: 'bottom-[10rem] left-3 sm:bottom-[7.5rem] sm:left-5',
  /* Beside the dock where there's room, or else in the top corner: the foot of this one is all buttons. */
  music: 'top-3 left-3 xl:top-auto xl:bottom-4 xl:left-5',
  games: 'bottom-20 left-3 sm:bottom-5 sm:left-5',
  study: 'bottom-3 left-3 sm:bottom-5 sm:left-5',
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function PetCorner({
  roomId,
  selfId,
  activity,
  messages,
  onCall,
  onSuggest,
  open,
  onOpen: setOpen,
  onName,
  side = 'right',
}: {
  roomId: string
  selfId: string | undefined
  /** The activity on screen, if any: the pet comes along as a small companion. */
  activity: string | null
  messages: ChatMessage[]
  onCall: boolean
  /** Carry out what the pet suggested, for the things outside the pet itself. */
  onSuggest: (action: 'games' | 'watch' | 'study' | 'call' | 'music') => void
  /** Its own page, which is also where you adopt one. Opened from here or from the space's menu. */
  open: boolean
  onOpen: (open: boolean) => void
  /** What it's called, for the space's menu; null when there isn't one. */
  onName: (name: string | null) => void
  /** Which edge it sits at on the table, so it talks towards the middle. */
  side?: 'left' | 'right'
}) {
  const hidden = activity !== null
  const pets = usePet(roomId)
  const name = pets.pet?.name ?? null
  useEffect(() => onName(name), [name, onName])

  /*
   * What is going on around it, from any activity, at a pace it can keep up
   * with: one reaction every few seconds, except the big moments.
   */
  const [cue, setCue] = useState<PetCue | null>(null)
  const lastCue = useRef(0)
  usePetCues((next) => {
    const now = Date.now()
    const big = next.kind === 'win' || next.kind === 'lose' || next.kind === 'break'
    if (!big && now - lastCue.current < 3000) return
    lastCue.current = now
    setCue(next)
    /* After a game or at a study break, it may have an idea — a moment later, once the cheering is over. */
    if (next.kind === 'win' || next.kind === 'lose') window.setTimeout(() => ask.current('gameover', next.kind as 'win' | 'lose'), 7000)
    if (next.kind === 'break') window.setTimeout(() => ask.current('break'), 4000)
  })
  const scene = usePetScene()

  /*
   * The room's music, read from the shared session (never driven from here):
   * it bobs along while something plays and notices when the song changes.
   */
  const music = useMusic()
  const track = music.snapshot?.track ?? null
  const dancing = !!track && !!music.snapshot?.playing
  const lastTrack = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    const id = track?.id ?? null
    const was = lastTrack.current
    lastTrack.current = id
    if (was !== undefined && id && id !== was && dancing) petCue('tune', track?.artist ?? undefined)
  }, [track?.id, track?.artist, dancing])
  /* Paused and resumed — the same song stopping and starting, not a new one. */
  const wasPlaying = useRef<boolean | undefined>(undefined)
  const musicOn = !!music.snapshot?.playing
  const musicAction = music.snapshot?.by?.action
  useEffect(() => {
    const was = wasPlaying.current
    wasPlaying.current = musicOn
    if (was === undefined || !track) return
    if (was && !musicOn && musicAction === 'pause') petCue('hush')
    if (!was && musicOn && musicAction === 'play') petCue('resume')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicOn])
  const listening = dancing && track ? `${track.title}${track.artist ? ` by ${track.artist}` : ''}` : null

  /* The room's chat: it laughs along, goes soft at hearts, and answers to its name. */
  const mountedAt = useRef(Date.now())
  const heard = useRef<string | null>(null)
  const petName = pets.pet?.name ?? null
  useEffect(() => {
    const latest = messages.at(-1)
    if (!latest || latest.id === heard.current || Date.parse(latest.createdAt) < mountedAt.current - 2000) return
    heard.current = latest.id
    const text = latest.body
    const who = latest.author.name
    if (petName && new RegExp(`(^|[^\\p{L}])${escapeRegExp(petName)}([^\\p{L}]|$)`, 'iu').test(text) && !/\bsorry\b/i.test(text)) petCue('hello', who)
    else if (/😂|🤣|💀|\b(lol+|lmao+|haha+|hehe+)\b/i.test(text)) petCue('laugh', who)
    else if (/❤️|😍|🥰|💗|💕/.test(text)) petCue('love', who)
    else if (/😭|😢|🥺/.test(text)) petCue('aww', who)
  }, [messages, petName])

  /* Tucked away by choice, on this device. */
  const [tucked, setTucked] = useState(() => {
    try {
      return localStorage.getItem('huddle.petTucked') === '1'
    } catch {
      return false
    }
  })
  const tuck = (value: boolean) => {
    setTucked(value)
    try {
      localStorage.setItem('huddle.petTucked', value ? '1' : '0')
    } catch {
      /* Not remembered; still tucked for now. */
    }
  }
  const spot = activity ? COMPANION_SPOT[activity] : undefined

  /*
   * Wherever you put it. Picked up and carried (or moved with the arrow keys),
   * it stays there — separately on the hub and in each activity, since a good
   * spot over a film is a bad one over a quiz. Stored as a share of the
   * screen so it lands in the same place after a resize.
   */
  const where = activity ?? 'hub'
  const [placed, setPlaced] = useState<Record<string, { x: number; y: number }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('huddle.petSpots') ?? '{}') as Record<string, { x: number; y: number }>
    } catch {
      return {}
    }
  })
  const hubBox = useRef<HTMLDivElement>(null)
  const companionBox = useRef<HTMLDivElement>(null)
  const carry = useRef<{ left: number; top: number; width: number; height: number } | null>(null)
  const [live, setLive] = useState<{ left: number; top: number } | null>(null)
  const box = () => (activity ? companionBox.current : hubBox.current)
  const fit = (left: number, top: number, width: number, height: number) => ({
    left: Math.max(4, Math.min(window.innerWidth - width - 4, left)),
    top: Math.max(4, Math.min(window.innerHeight - height - 4, top)),
  })
  const save = (left: number, top: number) => {
    const next = { ...placed, [where]: { x: left / window.innerWidth, y: top / window.innerHeight } }
    setPlaced(next)
    try {
      localStorage.setItem('huddle.petSpots', JSON.stringify(next))
    } catch {
      /* Not remembered past this visit. */
    }
  }
  const onDrag = (phase: 'start' | 'move' | 'end', dx: number, dy: number) => {
    const el = box()
    if (phase === 'start') {
      if (!el) return
      const r = el.getBoundingClientRect()
      carry.current = { left: r.left, top: r.top, width: r.width, height: r.height }
      setLive({ left: r.left, top: r.top })
      return
    }
    const c = carry.current
    if (!c) return
    if (phase === 'move') {
      setLive(fit(c.left + dx, c.top + dy, c.width, c.height))
      return
    }
    carry.current = null
    setLive((current) => {
      if (current) save(current.left, current.top)
      return null
    })
  }
  const onNudge = (dx: number, dy: number) => {
    const el = box()
    if (!el) return
    const r = el.getBoundingClientRect()
    const next = fit(r.left + dx, r.top + dy, r.width, r.height)
    save(next.left, next.top)
  }
  /* Where it sits right now: being carried, put somewhere, or its usual spot. */
  const saved = placed[where]
  /* In an activity, its usual corner gives way to whatever button lands under it; a spot you chose is yours. */
  const { spot: dodge, crowded } = useDodge(companionBox, !!spot && !saved && !live, `${where}:${tucked ? 'tucked' : 'out'}`)
  const position: React.CSSProperties | undefined = live
    ? { position: 'fixed', left: live.left, top: live.top, right: 'auto', bottom: 'auto' }
    : saved
      ? /* Kept on screen if the window has shrunk since. */
        { position: 'fixed', left: `min(${saved.x * 100}vw, calc(100vw - ${activity ? 7.5 : 12}rem))`, top: `min(${saved.y * 100}vh, calc(100vh - ${activity ? 9 : 14}rem))`, right: 'auto', bottom: 'auto' }
      : undefined
  const companionPosition: React.CSSProperties | undefined =
    position ?? (activity && dodge ? { position: 'fixed', left: dodge.left, top: dodge.top, right: 'auto', bottom: 'auto' } : undefined)

  /*
   * Suggestions, in its own words (written by the model on the server).
   *
   * Asked for only at natural moments — walking in, coming back to the hub,
   * a few quiet minutes, after a game, a long pause in a film, a study break —
   * and never mid-round or mid-focus. Waving one off makes it wait longer
   * next time; taking one up resets that. The server holds the room to one
   * line every few minutes whoever asks, so this can't run up a bill.
   */
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const askedAt = useRef(0)
  const patience = useRef(4 * 60_000)
  const sheetOpen = useRef(false)
  sheetOpen.current = open
  const now = useRef({ activity, onCall, scene, tucked, listening, pet: pets.pet, suggest: pets.suggest })
  now.current = { activity, onCall, scene, tucked, listening, pet: pets.pet, suggest: pets.suggest }
  const ask = useRef(async (_moment: SuggestMoment, _result: 'win' | 'lose' | null = null) => {})
  ask.current = async (moment, result = null) => {
    const c = now.current
    if (!c.pet || c.pet.pose !== 'normal' || sheetOpen.current || document.hidden || c.scene === 'focus') return
    if (c.activity && (c.tucked || !COMPANION_SPOT[c.activity])) return
    /* The big moments only need a short breather; anything else waits its turn. */
    const wait = moment === 'gameover' || moment === 'break' ? 90_000 : patience.current
    if (Date.now() - askedAt.current < wait) return
    askedAt.current = Date.now()
    const line = await c.suggest({
      moment,
      activity: c.activity ?? 'hub',
      hour: new Date().getHours(),
      onCall: c.onCall,
      watching: c.activity === 'watch' ? petWatching() : null,
      listening: c.listening,
      result,
    })
    if (line) setSuggestion(line)
  }

  /* Walking in, and coming back to the hub from an activity. */
  const previousActivity = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    const was = previousActivity.current
    previousActivity.current = activity
    if (activity !== null) return
    const moment: SuggestMoment = was === undefined ? 'arrived' : 'back'
    const timer = window.setTimeout(() => ask.current(moment), moment === 'arrived' ? 25_000 : 12_000)
    return () => window.clearTimeout(timer)
  }, [activity])

  /* A few quiet minutes in the hub. */
  useEffect(() => {
    if (activity !== null) return
    const timer = window.setInterval(() => ask.current('idle'), 60_000)
    return () => window.clearInterval(timer)
  }, [activity])

  /* The film has been paused long enough for it to doze off. */
  useEffect(() => {
    if (scene === 'dozing') void ask.current('paused')
  }, [scene])

  /* A suggestion nobody answered fades on its own, and counts as a soft no. */
  useEffect(() => {
    if (!suggestion) return
    const timer = window.setTimeout(() => {
      setSuggestion(null)
      patience.current = Math.min(40 * 60_000, patience.current * 1.5)
    }, 25_000)
    return () => window.clearTimeout(timer)
  }, [suggestion])

  /* Somebody adopted it while you were doing something else: it introduces itself. */
  const adopter = pets.adoptedBy
  useEffect(() => {
    if (adopter && adopter.id !== selfId && !sheetOpen.current) setSuggestion({ id: `born-${adopter.id}`, line: `Hello! ${adopter.name.split(' ')[0]} just adopted me.`, action: 'none' })
  }, [adopter, selfId])

  const accept = (action: SuggestAction) => {
    setSuggestion(null)
    patience.current = 4 * 60_000
    if (action === 'feed') setOpen(true)
    else if (action === 'play') void pets.act('play')
    else if (action !== 'none') onSuggest(action)
  }
  const dismiss = () => {
    setSuggestion(null)
    patience.current = Math.min(40 * 60_000, patience.current * 2)
  }
  const [level, setLevel] = useState(0)
  const [speaker, setSpeaker] = useState<string | null>(null)
  const mimic = useMimic({
    onClip: (blob) => {
      void pets.sendVoice(blob)
      void pets.act('talk')
    },
    onLevel: setLevel,
  })

  /* Someone else talked to it: say it back here too. */
  const playing = useRef(false)
  const hiddenRef = useRef(hidden)
  hiddenRef.current = hidden
  useEffect(() => {
    const clip = pets.voice
    /* Not over a film or a song — only when the pet is actually in view. */
    if (!clip || playing.current || hiddenRef.current) return
    playing.current = true
    setSpeaker(clip.by.name)
    void playSqueaky(clip.blob, setLevel).finally(() => {
      playing.current = false
      setSpeaker(null)
    })
  }, [pets.voice])

  /* The microphone is only for the sheet; closing it, or leaving, turns it off. */
  const stopMimic = mimic.stop
  useEffect(() => {
    if (!open) stopMimic()
  }, [open, stopMimic])

  if (!pets.loaded) return null

  return (
    <MotionConfig reducedMotion="user">
      {!hidden && !pets.pet && (
        <button type="button" onClick={() => setOpen(true)} className="group arrive pointer-events-auto mb-2 flex flex-col max-lg:hidden items-center gap-2 rounded-[1rem] p-2 outline-offset-2">
          <motion.span className="block" style={{ originY: 1 }} animate={{ rotate: [0, -7, 6, -3, 0] }} transition={{ repeat: Infinity, repeatDelay: 4, duration: 1.1 }}><Egg className="w-14 transition-transform duration-300 ease-(--spring) group-hover:-translate-y-2 sm:w-18" /></motion.span>
          <span className="title title-s">Adopt a pet</span>
        </button>
      )}
      <AnimatePresence>
        {!hidden && pets.pet && (
          <motion.div
            key="corner"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            data-pet-corner
            ref={hubBox}
            style={position}
            className="pointer-events-auto relative z-30 mb-2.5 flex w-28 flex-col items-end lg:w-48 lg:items-center"
          >
            <>
                <PetSuggestion suggestion={hidden ? null : suggestion} name={pets.pet.name} placement={side === 'left' ? 'right' : 'left'} onAccept={accept} onDismiss={dismiss} />
                <LivePet
                  pet={pets.pet}
                  event={pets.event}
                  selfId={selfId}
                  mimic={mimic.mode}
                  level={level}
                  speaker={speaker}
                  className="h-28 w-24 lg:h-52 lg:w-48 lg:[@media(max-height:760px)]:h-40 lg:[@media(max-height:760px)]:w-36"
                  bubbleSide={side === 'left' ? 'right' : 'left'}
                  onStroke={() => void pets.act('pet')}
                  cue={cue}
                  scene={scene}
                  dancing={dancing}
                  onDrag={onDrag}
                  onNudge={onNudge}
                />
                <button type="button" onClick={() => setOpen(true)} aria-label={`Look after ${pets.pet.name}`} className="btn btn-small -mt-1 max-w-full gap-2">
                  <span className="truncate font-bold">{pets.pet.name}</span>
                  <span className={cn('max-sm:hidden', pets.pet.mood === 'hungry' || pets.pet.mood === 'sad' ? 'text-signal-bright' : 'text-mist')}>{pets.pet.pose === 'away' ? 'away' : pets.pet.pose === 'corner' ? 'sulking' : MOOD_LINE[pets.pet.mood]}</span>
                </button>
                <PetFeelings pet={pets.pet} selfId={selfId} onSorry={() => void pets.act('sorry')} />
              </>
          </motion.div>
        )}
      </AnimatePresence>

      {/*
        The companion: the same pet, smaller, along for whatever you are doing.
        Portalled, so it sits above the activity's stage (135) and under the
        room panel (138), which can cover it.
      */}
      {createPortal(
        <AnimatePresence>
          {spot && pets.pet && (
            <motion.div
              key="companion"
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
              ref={companionBox}
              style={companionPosition}
              /* Glides between spots when it steps aside; follows the finger exactly while carried. */
              layout={live ? false : 'position'}
              className={cn('fixed z-[136] flex flex-col items-center', spot)}
            >
              {tucked || crowded ? (
                <button
                  type="button"
                  /* Made small by a crowded screen, not by you: tapping it opens the pet rather than unfolding it onto the buttons. */
                  onClick={() => (tucked ? tuck(false) : setOpen(true))}
                  aria-label={tucked ? `Bring ${pets.pet.name} back` : `Open ${pets.pet.name}`}
                  title={tucked ? `Bring ${pets.pet.name} back` : `${pets.pet.name} made room — tap to open`}
                  className="grid size-12 place-items-center overflow-hidden rounded-[0.8rem] bg-hearts shadow-[0_0_0_0.2rem_var(--color-bone)] transition-transform hover:scale-108"
                >
                  <PetArt face species={pets.pet.species} expression="idle" className="size-10" />
                </button>
              ) : (
                <>
                  <PetSuggestion suggestion={suggestion} name={pets.pet.name} placement="above" onAccept={accept} onDismiss={dismiss} />
                  <LivePet
                    pet={pets.pet}
                    event={pets.event}
                    selfId={selfId}
                    mimic={mimic.mode}
                    level={level}
                    speaker={speaker}
                    className="h-24 w-20 sm:h-32 sm:w-28"
                      onStroke={() => void pets.act('pet')}
                    cue={cue}
                    scene={scene}
                    dancing={dancing}
                    onDrag={onDrag}
                    onNudge={onNudge}
                  />
                  <div className="-mt-1 flex items-center gap-1">
                    <button type="button" onClick={() => setOpen(true)} aria-label={`Look after ${pets.pet.name}`} className="btn btn-small min-h-9 max-w-32 px-3"><span className="truncate">{pets.pet.name}</span></button>
                    <button type="button" onClick={() => tuck(true)} aria-label={`Tuck ${pets.pet.name} away`} title={`Tuck ${pets.pet.name} away`} className="btn btn-icon size-9 min-h-9"><Minus aria-hidden className="size-4" /></button>
                  </div>
                  <PetFeelings pet={pets.pet} selfId={selfId} onSorry={() => void pets.act('sorry')} />
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {open && <PetHome pets={pets} selfId={selfId} mimic={mimic} level={level} speaker={speaker} onClose={() => setOpen(false)} />}
    </MotionConfig>
  )
}
