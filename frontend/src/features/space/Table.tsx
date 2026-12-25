import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, UserPlus } from 'lucide-react'

import type { ActivityId } from '@/features/dashboard/hub/activities'
import { onWave } from '@/features/fun/anchors'
import { FunDock } from '@/features/fun/FunDock'
import type { FunEvent, useFun } from '@/features/fun/useFun'
import { useMusic } from '@/features/music/MusicContext'
import { Figure, Ghost } from '@/features/people/Figure'
import { dealtLook, reactionFace, SURPRISED } from '@/features/people/look'
import { Board, ripple } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'
import { Poster } from '@/features/play/Poster'
import type { Room } from '@/features/rooms/api'
import { RoomMenu } from '@/features/space/SpaceDock'
import type { Character } from '@/lib/characters'
import { calm, SPRING } from '@/lib/motion'
import { CLUB, inviteLink } from '@/lib/routes'
import { cn } from '@/lib/utils'

export type HubMember = { id: string; name: string; owner: boolean; you: boolean; character: Character }

/**
 * How tall somebody standing is, for this many places. Few people stand close
 * and large. A crowd stands in two rows, or three on a phone.
 */
const tallFor = (places: number) =>
  places <= 2 ? '[--tall:min(44svh,84cqw)] sm:[--tall:min(50svh-var(--song,0rem)*0.8,32cqw)]'
    : places <= 3 ? '[--tall:min(38svh,66cqw)] sm:[--tall:min(50svh-var(--song,0rem)*0.8,30cqw)]'
      : places <= 5 ? '[--tall:min(27svh,68cqw)] sm:[--tall:min(47svh-var(--song,0rem)*0.8,29cqw)]'
        : places <= 7 ? '[--tall:min(26svh,60cqw)] sm:[--tall:min(43svh-var(--song,0rem)*0.8,21cqw)]'
          : '[--tall:min(19svh,46cqw)] sm:[--tall:min(28svh,20cqw)]'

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
export function Table({ room, rooms, people, watching, onGo, onAbout, onPet, petName, covered, insetRight, fun, youId, error }: {
  room: Room
  rooms: Room[]
  people: HubMember[]
  /** Whoever has Watch open. */
  watching: { id: string; name: string }[]
  onGo: (activity: ActivityId) => void
  onAbout: () => void
  onPet: () => void
  petName: string | null
  /** An activity is on top. This stays mounted, so coming back is instant, but it can't be tabbed into. */
  covered: boolean
  insetRight: number
  fun: ReturnType<typeof useFun>
  youId: string | null
  error?: string | null
}) {
  const { snapshot } = useMusic()
  const song = snapshot?.track
  const others = useMemo(() => people.filter((person) => !person.you).map(({ id, name }) => ({ id, name })), [people])
  const names = watching.map((viewer) => (viewer.id === youId ? 'You' : viewer.name))
  const viewers = names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`
  const quiet = watching.length === 0 && !song
  const doing = (id: string) => {
    if (watching.some((viewer) => viewer.id === id)) return 'Watching'
    const hears = song && snapshot?.playing ? snapshot.listeners.find((one) => one.id === id) : undefined
    return hears ? (hears.singing ? 'Singing' : 'Listening') : null
  }
  const places = people.length + (people.length < 13 ? 1 : 0)

  return (
    <div data-hub-stage inert={covered} data-lenis-prevent className={cn('absolute inset-0 overflow-y-auto transition-[padding] duration-300', covered && 'invisible')} style={{ paddingRight: `${insetRight}rem` }}>
      {/* Laid flat under everyone here. Under an activity it's the wall behind it, and never moves as you change. */}
      <Board live={covered} className={cn('fixed', covered ? 'visible' : 'invisible')} />
      <span aria-hidden className="pointer-events-none fixed inset-x-0 top-[18svh] -z-10 h-[64svh] bg-[radial-gradient(closest-side,rgb(143_31_36/0.42),transparent)]" />
      <Board floor live={!covered} className="fixed top-[30svh] sm:top-[46svh] [mask-image:linear-gradient(to_bottom,transparent,#000_38%)]" />
      <div className="sheet @container flex min-h-full max-w-none flex-col items-center gap-6 pb-[calc(var(--tabs)+var(--song,0rem)+0.6rem)] pt-10 text-center sm:pt-[clamp(1.5rem,5svh,4rem)]">
        <header className="w-full">
          <Poster text={room.name} most={8} className="max-md:hidden" />
          <RoomMenu room={room} rooms={rooms} onAbout={onAbout} onPet={onPet} petName={petName} side="bottom" className="mx-auto flex w-full items-center justify-center gap-2 md:hidden"><Poster as="p" text={room.name} most={3.6} share={84} className="pb-1" /><ChevronDown aria-hidden className="size-6 shrink-0 text-mist" /></RoomMenu>
          <div className="mt-4 flex min-h-12 flex-wrap items-center justify-center gap-2.5 text-[1.08rem] text-mist">
            {error ? <p role="alert" className="font-medium text-signal-bright">{error}</p>
              : quiet ? <p>{others.length === 0 ? 'Just you so far. Pick something below, or send someone the link.' : 'Nothing on yet. Pick something below.'}</p> : (
              <>
                {watching.length > 0 && <button type="button" onClick={() => onGo('watch')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{viewers} {names.length === 1 && names[0] !== 'You' ? 'is' : 'are'} watching</span></button>}
                {song && <button type="button" onClick={() => onGo('music')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{snapshot?.playing ? 'On now' : 'Paused'}: {song.title}</span></button>}
              </>
            )}
          </div>
        </header>
        <ul aria-label="At the table" className={cn('mt-auto flex w-full flex-wrap items-end justify-center gap-y-3', tallFor(places), places > 7 ? 'gap-x-[clamp(0.25rem,1.2cqw,1.25rem)]' : 'gap-x-[clamp(0.25rem,3.2cqw,3.5rem)]', places > 3 && 'max-sm:pb-28', places > 7 && 'sm:px-28')}>
          <AnimatePresence mode="popLayout" initial>
            {people.map((person, i) => (
              <motion.li key={person.id} layout="position" exit={{ opacity: 0, y: -80 }} transition={SPRING.card} className="flex min-w-18 flex-col items-center">
                <Person person={person} place={i} pulling={faceNow(person.id, fun.events)} dancing={doing(person.id) === 'Listening' || doing(person.id) === 'Singing'} />
                <div className="mt-2 h-[5.4rem] w-full max-w-44">
                  <p className="title title-s truncate">{person.you ? 'You' : person.name}</p>
                  {person.you
                    ? <div className="mt-1.5"><FunDock others={others} events={fun.events} youId={youId} enabled={!covered} onEmote={fun.emote} onThrow={fun.throwAt} onToy={fun.play} /></div>
                    : <p className="truncate text-mist">{doing(person.id)}</p>}
                </div>
              </motion.li>
            ))}
            {people.length < 13 && <motion.li key="invite" layout="position" transition={SPRING.card}><Invite code={room.slug} /></motion.li>}
          </AnimatePresence>
        </ul>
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
function Person({ person, place, pulling, dancing }: { person: HubMember; place: number; pulling?: number; dancing: boolean }) {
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
        drag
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
        className="relative origin-bottom cursor-grab touch-pan-y active:cursor-grabbing"
      >
        {person.you ? <Go to={CLUB.card} draggable={false} aria-label="You. Change how you look" title="Change how you look" onClick={(event) => { if (held.current) event.preventDefault() }} className="block rounded-[1.5rem] outline-offset-4">{body}</Go> : body}
      </motion.div>
    </span>
  )
}

/** The next place, only an outline until somebody takes it. */
function Invite({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const look = useMemo(() => ({ ...dealtLook(code), pose: 2, hair: 1 }), [code])
  useEffect(() => {
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [state])
  return (
    <button type="button" onClick={() => void navigator.clipboard.writeText(inviteLink(code)).then(() => setState('copied'), () => setState('failed'))} className="group flex min-w-18 flex-col items-center rounded-[1.5rem] outline-offset-4">
      <span className="relative block">
        <Ghost look={look} className="text-mist opacity-75 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute inset-x-0 top-[29%] grid place-items-center"><span className="grid size-[clamp(2.4rem,calc(var(--tall)*0.135),3.6rem)] place-items-center rounded-full bg-hearts text-bone transition-[scale] duration-300 ease-(--spring) group-hover:scale-115">{state === 'copied' ? <Check aria-hidden className="size-1/2" /> : <UserPlus aria-hidden className="size-1/2" />}</span></span>
      </span>
      <span role="status" className="mt-2 block h-[5.4rem]"><span className="title title-s block">{state === 'copied' ? 'Link copied' : state === 'failed' ? code : 'Invite'}</span></span>
    </button>
  )
}
