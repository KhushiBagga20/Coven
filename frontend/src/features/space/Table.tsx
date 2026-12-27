import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, DoorClosed, SmilePlus, UserPlus, X } from 'lucide-react'

import type { ActivityId } from '@/features/dashboard/hub/activities'
import { onWave } from '@/features/fun/anchors'
import { describe } from '@/features/fun/describe'
import { FunTray, TRAY_REM, useEmoteKeys } from '@/features/fun/FunTray'
import type { FunEvent, useFun } from '@/features/fun/useFun'
import { useMusic } from '@/features/music/MusicContext'
import { figureWidth, useArt } from '@/features/people/drawing'
import { Figure, Ghost } from '@/features/people/Figure'
import { dealtLook, reactionFace, SURPRISED, type Look } from '@/features/people/look'
import { Board, ripple } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'
import { Poster } from '@/features/play/Poster'
import type { Room } from '@/features/rooms/api'
import { arrange } from '@/features/space/arrange'
import { RoomMenu } from '@/features/space/SpaceDock'
import type { Door } from '@/features/space/useDoor'
import { TableTimer, timerIsOn } from '@/features/study/FocusTimer'
import { useStudyTimer } from '@/features/study/useStudyTimer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { Character } from '@/lib/characters'
import { calm, SPRING } from '@/lib/motion'
import { CLUB, inviteLink } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

/** The most people drawn at once with a place still open beside them. */
const MOST = 13

export type HubMember = { id: string; name: string; owner: boolean; you: boolean; character: Character }

/** How much of the width the space's name may have. */
const BANNER = 0.94
/** The room there is, as it changes. */
function useRoom() {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [room, setRoom] = useState({ width: 0, height: 0 })
  useEffect(() => {
    if (!node) return
    const watcher = new ResizeObserver(([entry]) => entry && setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }))
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [node])
  return [setNode, room] as const
}

/** The face somebody is pulling, because of the last thing they did or had done to them. */
function faceNow(id: string, events: FunEvent[]) {
  for (const event of [...events].reverse()) {
    if (event.kind === 'emote' && event.from.id === id) return reactionFace(event.emote)
    if (event.kind === 'throw' && event.to.id === id) return SURPRISED
  }
}

/**
 * A space, with everyone in it.
 *
 * It answers the two questions you walk in with (who's here, and what's going
 * on) by showing you: people stand on the board as themselves, move if there's
 * music, and say what they're doing underneath. What to do next is on the dock.
 */
export function Table({ room, rooms, people, watching, door, onGo, onAbout, onPet, petName, covered, insetLeft, insetRight, insetFoot, roomy, fun, youId, error }: {
  room: Room
  rooms: Room[]
  people: HubMember[]
  /** Whoever has Watch open. */
  watching: { id: string; name: string }[]
  door: Door
  onGo: (activity: ActivityId) => void
  onAbout: () => void
  onPet: () => void
  petName: string | null
  /** An activity is on top. This stays mounted, so coming back is instant, but it can't be tabbed into. */
  covered: boolean
  /** Rem the music has on the left. */
  insetLeft: number
  /** Rem the chat has on the right. */
  insetRight: number
  /** Rem the pet has below everyone, where there's no side for it to sit at. */
  insetFoot: number
  /** The music has its own place beside the table, so it needn't be said here too. */
  roomy: boolean
  fun: ReturnType<typeof useFun>
  youId: string | null
  error?: string | null
}) {
  const { snapshot } = useMusic()
  const song = snapshot?.track
  const art = useArt()
  /* You're last, so you're always in the front row and beside the empty place. */
  const seated = useMemo(() => [...people.filter((person) => !person.you), ...people.filter((person) => person.you)], [people])
  const others = useMemo(() => people.filter((person) => !person.you).map(({ id, name }) => ({ id, name })), [people])
  const names = watching.map((viewer) => (viewer.id === youId ? 'You' : viewer.name))
  const viewers = names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`
  /* Study listens for itself while it's open; the table does the rest of the time. */
  const timer = useStudyTimer(room.id, !covered)
  const timing = timer.snapshot?.roomId === room.id && timerIsOn(timer)
  const quiet = watching.length === 0 && (roomy || !song) && !timing
  const doing = (id: string) => {
    if (watching.some((viewer) => viewer.id === id)) return 'Watching'
    const hears = song && snapshot?.playing ? snapshot.listeners.find((one) => one.id === id) : undefined
    return hears ? (hears.singing ? 'Singing' : 'Listening') : null
  }

  const [reacting, setReacting] = useState(false)
  const [holding, setHolding] = useState<string | null>(null)
  const shut = () => { setReacting(false); setHolding(null) }
  useEmoteKeys(!covered, fun.emote)
  useEffect(() => { if (covered) shut() }, [covered])
  const aim = holding && others.length > 0 ? holding : null
  /* What a screen reader hears: the latest thing that happened, politely. */
  const latest = fun.events.at(-1)

  const [ground, stage] = useRoom()
  const rem = typeof window === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const wide = useMediaQuery('(min-width: 768px)')
  const inviting = door.inviting && people.length < MOST
  const ghost = useMemo(() => ({ ...dealtLook(room.slug), pose: 2, hair: 1 }), [room.slug])
  const widths = [...seated.map((person) => person.character.look), ...(inviting ? [ghost] : [])].map((look) => (art ? figureWidth(look, art) : 0.4))
  /* The name is a banner behind everyone. The top of it shows over their heads, and the rest is theirs to stand in front of. */
  const letters = Math.min(17 * rem, (stage.width * BANNER) / (Math.max(4, room.name.length) * 0.475))
  const { tall, across, apart } = arrange(widths, { width: stage.width, height: stage.height - (wide ? letters * 0.5 + (quiet && !error ? 0 : 3.6 * rem) : 9.5 * rem) }, rem, wide ? 150 : 128)

  /* Too close together for a picture as well as a word on what's under them. */
  const close = tall * 0.4 + apart < 6.4 * rem
  /* How many stand behind the front row. */
  const back = Math.floor((widths.length - 1) / across) * across

  return (
    <div data-hub-stage inert={covered} data-lenis-prevent className={cn('absolute inset-0 select-none overflow-y-auto overflow-x-hidden', covered && 'invisible')}>
      {/* Laid flat under everyone here. Under an activity it's the wall behind it, and never moves as you change. */}
      <Board live={covered} className={cn('fixed', covered ? 'visible' : 'invisible')} />
      <span aria-hidden className="pointer-events-none fixed inset-x-0 top-[18svh] -z-10 h-[64svh] bg-[radial-gradient(closest-side,rgb(143_31_36/0.42),transparent)]" />
      <Board floor live={!covered} className={cn('fixed [mask-image:linear-gradient(to_bottom,transparent,#000_38%)]', back > 0 ? 'top-[24svh]' : 'top-[30svh] sm:top-[46svh]')} />
      <div className="relative min-h-full transition-[padding] duration-300" style={{ paddingLeft: `${insetLeft}rem`, paddingRight: `${insetRight}rem` }}>
        {/* Only measures: everything between the music, the chat and the dock. */}
        <div className="pointer-events-none fixed inset-0 px-4 pb-[calc(var(--tabs)+var(--song,0rem)+var(--tray)+0.6rem)] pt-5 transition-[left,right] duration-300 md:px-6" style={{ left: `${insetLeft}rem`, right: `${insetRight}rem`, '--tray': `${Math.max(insetFoot, reacting ? TRAY_REM : 0)}rem` } as CSSVars}><div ref={ground} className="size-full" /></div>

        <div className="@container relative flex min-h-svh flex-col px-4 pb-[calc(var(--tabs)+var(--song,0rem)+var(--tray)+0.6rem)] pt-5 text-center md:px-6" style={{ '--tray': `${Math.max(insetFoot, reacting ? TRAY_REM : 0)}rem`, '--tall': `${tall}px`, '--name': close ? `calc(100% + ${apart - 4}px)` : 'max(100%, 6rem)' } as CSSVars}>
          <header className="relative">
            {(!quiet || error || !roomy) && (
              <div className="flex min-h-12 flex-wrap items-center justify-center gap-2.5 pb-2 text-[1.08rem] text-mist max-md:order-2">
                {error ? <p role="alert" className="font-medium text-signal-bright">{error}</p>
                  : quiet ? <p className="max-md:mt-2">{others.length === 0 ? 'Just you so far. Pick something below, or send someone the link.' : 'Nothing on yet. Pick something below.'}</p> : (
                    <>
                      {timing && <TableTimer timer={timer} onOpen={() => onGo('study')} />}
                      {watching.length > 0 && <button type="button" onClick={() => onGo('watch')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{viewers} {names.length === 1 && names[0] !== 'You' ? 'is' : 'are'} watching</span></button>}
                      {song && !roomy && <button type="button" onClick={() => onGo('music')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{snapshot?.playing ? 'On now' : 'Paused'}: {song.title}</span></button>}
                    </>
                  )}
              </div>
            )}
            {/* Out of the flow, so how tall it is never moves anybody. */}
            <div className="absolute inset-x-0 top-full h-0 max-md:hidden"><Poster text={room.name} most={17} share={BANNER * 100} className="text-hearts" /></div>
            <RoomMenu room={room} rooms={rooms} door={door} onAbout={onAbout} onPet={onPet} petName={petName} side="bottom" className="mx-auto flex w-full items-center justify-center gap-2 md:hidden"><Poster as="p" text={room.name} most={4.4} share={84} className="pb-1 text-hearts" /><ChevronDown aria-hidden className="size-6 shrink-0 text-mist" /></RoomMenu>
          </header>
          <span className="sr-only" role="status" aria-live="polite">{latest ? describe(latest, youId) : ''}</span>
          <ul data-hub-row aria-label="At the table" className="relative mt-auto flex w-full flex-wrap items-end justify-center gap-y-1" style={{ columnGap: apart }}>
            <AnimatePresence mode="popLayout" initial>
              {seated.flatMap((person, i) => [
                  i > 0 && i % across === 0 && <li key={`row-${i}`} aria-hidden className="h-0 basis-full" />,
                  <motion.li key={person.id} layout="position" exit={{ opacity: 0, y: -80 }} transition={SPRING.card} className="flex flex-col items-center">
                    <Person person={person} place={i} pulling={faceNow(person.id, fun.events)} dancing={doing(person.id) === 'Listening' || doing(person.id) === 'Singing'} onPick={aim ? (person.you ? () => setHolding(null) : () => fun.throwAt(person.id, aim)) : undefined} />
                    {/* As wide as the person, so a long name can't push anyone along. */}
                    <div className={cn('mt-2 flex w-0 min-w-full flex-col items-center', i < back ? 'h-[2.7rem]' : 'h-[4.2rem]')}>
                      <p className="title title-s max-w-(--name) shrink-0 truncate pb-0.5">{person.you ? 'You' : person.name}</p>
                      {person.you
                        ? <button type="button" onClick={() => (reacting ? shut() : setReacting(true))} aria-expanded={reacting} className={cn('btn btn-small mt-1 rounded-full', close && 'px-2.5', reacting && 'btn-ink')}>{!close && <SmilePlus aria-hidden className="size-5" />} React</button>
                        : <p className="whitespace-nowrap text-mist">{doing(person.id)}</p>}
                    </div>
                  </motion.li>,
              ])}
              {inviting && people.length % across === 0 && <li key="row-last" aria-hidden className="h-0 basis-full" />}
              {inviting && <motion.li key="invite" layout="position" exit={{ opacity: 0, scale: 0.9 }} transition={SPRING.card}><Invite code={room.slug} look={ghost} door={door} close={close} /></motion.li>}
            </AnimatePresence>
          </ul>
        </div>
      </div>
      <div className="pointer-events-none fixed bottom-[calc(var(--tabs)+var(--song,0rem)+0.4rem)] z-40 flex justify-center px-3 transition-[left,right] duration-300" style={{ left: `${insetLeft}rem`, right: `${insetRight}rem` }}>
        <AnimatePresence>{reacting && !covered && <FunTray others={others} holding={aim} onHold={setHolding} onEmote={fun.emote} onThrow={fun.throwAt} onToy={fun.play} onClose={shut} />}</AnimatePresence>
      </div>
    </div>
  )
}

/** Light the board under somebody's feet. */
const stamp = (node: HTMLElement | null, reach: number) => {
  const box = node?.getBoundingClientRect()
  if (box?.width) ripple(box.left + box.width / 2, box.bottom - 4, reach)
}

/** Somebody, on the board. They can be picked up and swung about; they always land where they were. */
function Person({ person, place, pulling, dancing, onPick }: {
  person: HubMember
  place: number
  pulling?: number
  dancing: boolean
  /** Set while something's about to be thrown: pressing them is choosing them. */
  onPick?: () => void
}) {
  const figure = useRef<HTMLSpanElement>(null)
  const spot = useRef<HTMLSpanElement>(null)
  const held = useRef(false)
  const landed = useRef(false)
  useEffect(() => onWave((id) => {
    const node = figure.current
    if (id !== person.id || !node) return
    node.classList.remove('hop')
    /* Reading the layout lets the same animation start again from the top. */
    void node.offsetWidth
    node.classList.add('hop')
    window.setTimeout(() => stamp(spot.current, 4), 340)
  }), [person.id])
  const body = <span ref={figure} data-hub-member={person.id} data-hub-name={person.name} className="block origin-bottom"><Figure look={person.character.look} pulling={pulling} mood={dancing ? 'dancing' : 'idle'} delay={place * 1.3} /></span>
  return (
    <span ref={spot} className="relative block">
      <span aria-hidden className="figure-shadow" />
      <motion.div
        drag={!onPick}
        onTap={onPick}
        dragSnapToOrigin
        dragTransition={{ bounceStiffness: 260, bounceDamping: 14 }}
        initial={calm() ? false : { y: '-70svh', rotate: place % 2 ? 7 : -7 }}
        animate={{ y: 0, rotate: 0 }}
        whileHover={{ scale: 1.03 }}
        whileDrag={{ scale: 1.07, rotate: place % 2 ? -7 : 7, zIndex: 5 }}
        transition={{ ...SPRING.card, delay: landed.current ? 0 : place * 0.09 }}
        onAnimationComplete={() => {
          if (landed.current) return
          landed.current = true
          stamp(spot.current, 5)
        }}
        onDragStart={() => { held.current = true }}
        onDragEnd={() => { window.setTimeout(() => { held.current = false; stamp(spot.current, 5) }, 60) }}
        className={cn('relative origin-bottom touch-pan-y', onPick ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing')}
      >
        {person.you && !onPick ? <Go to={CLUB.card} state={{ from: window.location.pathname }} draggable={false} aria-label="You. Change how you look" title="Change how you look" onClick={(event) => { if (held.current) event.preventDefault() }} className="block rounded-[1.5rem] outline-offset-4">{body}</Go> : body}
      </motion.div>
    </span>
  )
}

/** The next place, only an outline until somebody takes it, and yours to put away. */
function Invite({ code, look, door, close }: { code: string; look: Look; door: Door; close: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [state])
  return (
    <div className="flex flex-col items-center">
      <button type="button" onClick={() => void navigator.clipboard.writeText(inviteLink(code)).then(() => setState('copied'), () => setState('failed'))} className="group flex flex-col items-center rounded-[1.5rem] outline-offset-4">
        <span className="relative block">
          <Ghost look={look} className="text-mist opacity-75 transition-opacity duration-300 group-hover:opacity-100" />
          <span className="absolute inset-x-0 top-[29%] grid place-items-center"><span className="grid size-[clamp(2.4rem,calc(var(--tall)*0.135),4.4rem)] place-items-center rounded-full bg-hearts text-bone transition-[scale] duration-300 ease-(--spring) group-hover:scale-115">{state === 'copied' ? <Check aria-hidden className="size-1/2" /> : <UserPlus aria-hidden className="size-1/2" />}</span></span>
        </span>
        <span role="status" className="title title-s mt-2 pb-0.5">{state === 'copied' ? 'Link copied' : state === 'failed' ? code : 'Invite'}</span>
      </button>
      <span className="flex h-[2.8rem] w-0 min-w-full flex-col items-center">
        {/* The owner shuts the space itself. Anyone else can only put this out of their own sight. */}
        <button type="button" onClick={() => (door.yours ? door.setClosed(true) : door.setHidden(true))} title={door.yours ? 'Nobody new can join until you let people in again' : 'Only for you. It’s in the space’s menu if you want it back'} className={cn('btn btn-small mt-1 rounded-full', close && 'px-2.5')}>{door.yours ? <>{!close && <DoorClosed aria-hidden className="size-4.5" />} Close</> : <>{!close && <X aria-hidden className="size-4.5" />} Hide</>}</button>
      </span>
    </div>
  )
}
