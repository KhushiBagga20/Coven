import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, ChevronDown, UserPlus } from 'lucide-react'

import type { ActivityId } from '@/features/dashboard/hub/activities'
import { CardBack, CourtCard } from '@/features/deck/CourtCard'
import { courtOf } from '@/features/deck/player'
import { onWave } from '@/features/fun/anchors'
import { FunDock } from '@/features/fun/FunDock'
import type { useFun } from '@/features/fun/useFun'
import { useMusic } from '@/features/music/MusicContext'
import { Board } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'
import { Poster } from '@/features/play/Poster'
import type { Room } from '@/features/rooms/api'
import { RoomMenu } from '@/features/space/SpaceDock'
import type { Character } from '@/lib/characters'
import { SPRING } from '@/lib/motion'
import { CLUB, inviteLink } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

export type HubMember = { id: string; name: string; owner: boolean; you: boolean; character: Character }

/**
 * Sitting in a space: its name, everyone's card face up, and whatever is on.
 *
 * It answers the two questions you walk in with (who's here, and what's going
 * on) without pressing anything. What to do next is on the dock.
 */
export function Table({ room, rooms, people, watching, onGo, onAbout, onPet, petName, covered, insetRight, fun, youId, error }: {
  room: Room
  rooms: Room[]
  people: HubMember[]
  /** Names of whoever has Watch open. */
  watching: string[]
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
  const viewers = watching.length < 3 ? watching.join(' and ') : `${watching[0]} and ${watching.length - 1} others`
  const quiet = watching.length === 0 && !song
  const width = people.length > 7 ? 'w-[clamp(5.4rem,12.5cqw,8.6rem)]' : people.length > 4 ? 'w-[clamp(6.6rem,15cqw,12rem)]' : 'w-[clamp(6.6rem,17cqw,14.5rem)]'

  return (
    <div data-hub-stage inert={covered} data-lenis-prevent className={cn('absolute inset-0 overflow-y-auto transition-[padding] duration-300', covered && 'invisible')} style={{ paddingRight: `${insetRight}rem` }}>
      {/* The one board in a space. Every section is laid on top of it, so it never moves as you change. */}
      <Board className="visible fixed" />
      <div className="sheet @container flex min-h-full max-w-none flex-col items-center gap-8 pb-[calc(var(--tabs)+2rem)] pt-10 text-center sm:pt-[clamp(2.5rem,7svh,5rem)]">
        <header className="w-full">
          <Poster text={room.name} most={8} className="max-md:hidden" />
          <RoomMenu room={room} rooms={rooms} onAbout={onAbout} onPet={onPet} petName={petName} side="bottom" className="mx-auto flex w-full items-center justify-center gap-2 md:hidden"><Poster as="p" text={room.name} most={3.6} share={84} className="pb-1" /><ChevronDown aria-hidden className="size-6 shrink-0 text-mist" /></RoomMenu>
          <div className="mt-4 flex min-h-12 flex-wrap items-center justify-center gap-2.5 text-[1.08rem] text-mist">
            {error ? <p role="alert" className="font-medium text-signal-bright">{error}</p>
              : quiet ? <p>{others.length === 0 ? 'Just you so far. Pick a suit to start something, or send someone the link.' : 'Nothing on yet. Pick a suit to start something.'}</p> : (
              <>
                {watching.length > 0 && <button type="button" onClick={() => onGo('watch')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{viewers} {watching.length === 1 && watching[0] !== 'You' ? 'is' : 'are'} watching</span></button>}
                {song && <button type="button" onClick={() => onGo('music')} className="btn max-w-full"><span aria-hidden className="lit" /><span className="truncate">{snapshot?.playing ? 'On now' : 'Paused'}: {song.title}</span></button>}
              </>
            )}
          </div>
        </header>
        <ul aria-label="At the table" className="my-auto flex flex-wrap justify-center gap-x-3 gap-y-6 sm:gap-x-6">
          {people.map((person, i) => (
            <li key={person.id} className={`arrive ${width}`} style={{ '--i': i } as CSSVars}>
              <Seat person={person} lean={(i - people.length / 2) * 1.6} />
              {person.you
                ? <div className="mt-3.5"><FunDock others={others} events={fun.events} youId={youId} enabled={!covered} onEmote={fun.emote} onThrow={fun.throwAt} onToy={fun.play} /></div>
                : <p className="title title-s mt-4 truncate">{person.name}</p>}
            </li>
          ))}
          {people.length < 13 && <li className={`arrive ${width}`} style={{ '--i': people.length } as CSSVars}><Invite code={room.slug} /></li>}
        </ul>
      </div>
    </div>
  )
}

/** Somebody's place. The card can be picked up and flicked about; it always comes back. */
function Seat({ person, lean }: { person: HubMember; lean: number }) {
  const card = useRef<HTMLSpanElement>(null)
  const held = useRef(false)
  useEffect(() => onWave((id) => {
    const node = card.current
    if (id !== person.id || !node) return
    node.classList.remove('hop')
    /* Reading the layout lets the same animation start again from the top. */
    void node.offsetWidth
    node.classList.add('hop')
  }), [person.id])
  const face = <span ref={card} data-hub-member={person.id} data-hub-name={person.name} className="lift"><CourtCard court={courtOf(person.character.card)} /></span>
  return (
    <motion.div drag dragSnapToOrigin dragTransition={{ bounceStiffness: 260, bounceDamping: 14 }} initial={{ rotate: lean }} animate={{ rotate: lean }} whileHover={{ rotate: 0 }} whileDrag={{ scale: 1.08, rotate: lean * 3 || 5, zIndex: 5 }} transition={SPRING.toss} onDragStart={() => { held.current = true }} onDragEnd={() => { window.setTimeout(() => { held.current = false }, 60) }} className="relative cursor-grab active:cursor-grabbing">
      {person.you ? <Go to={CLUB.card} draggable={false} aria-label="Your card. Change it" title="Change your card" onClick={(event) => { if (held.current) event.preventDefault() }} className="block rounded-[8%/5.7%] outline-offset-4">{face}</Go> : face}
    </motion.div>
  )
}

/** The next seat, face down until somebody takes it. */
function Invite({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  useEffect(() => {
    if (state !== 'copied') return
    const timer = window.setTimeout(() => setState('idle'), 2400)
    return () => window.clearTimeout(timer)
  }, [state])
  return (
    <button type="button" onClick={() => void navigator.clipboard.writeText(inviteLink(code)).then(() => setState('copied'), () => setState('failed'))} className="group block w-full rounded-[8%/5.7%] outline-offset-4">
      <span className="lift relative">
        <CardBack className="opacity-35 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute inset-0 grid place-items-center"><span className="grid aspect-square w-[38%] place-items-center rounded-full bg-hearts text-bone transition-[scale] duration-300 ease-(--spring) group-hover:scale-112">{state === 'copied' ? <Check aria-hidden className="size-1/2" /> : <UserPlus aria-hidden className="size-1/2" />}</span></span>
      </span>
      <span role="status" className="title title-s mt-4 block">{state === 'copied' ? 'Link copied' : state === 'failed' ? code : 'Invite'}</span>
    </button>
  )
}
