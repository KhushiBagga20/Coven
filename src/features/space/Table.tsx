import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'

import type { ActivityId } from '@/features/dashboard/hub/activities'
import { ACTIVITY_SUITS } from '@/features/deck/activities'
import { CardBack, CourtCard } from '@/features/deck/CourtCard'
import { SUITS } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import { courtOf } from '@/features/deck/player'
import { onWave } from '@/features/fun/anchors'
import { Board } from '@/features/play/Board'
import { useMusic } from '@/features/music/MusicContext'
import type { Character } from '@/lib/characters'
import { CLUB, inviteLink } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

export type HubMember = { id: string; name: string; owner: boolean; you: boolean; character: Character }

/**
 * Sitting in a space: everyone's card face up, and the four things you can do.
 *
 * It answers the two questions you walk in with (who's here, and what's going
 * on) without pressing anything.
 */
export function Table({ people, code, watching, onGo, covered, insetRight }: {
  people: HubMember[]
  code: string
  /** Names of whoever has Watch open. */
  watching: string[]
  onGo: (activity: ActivityId) => void
  /** An activity is on top. This stays mounted, so coming back is instant, but it can't be tabbed into. */
  covered: boolean
  insetRight: number
}) {
  const { snapshot } = useMusic()
  const song = snapshot?.track
  const list = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`)

  return (
    <div data-hub-stage inert={covered} data-lenis-prevent className="absolute inset-0 overflow-y-auto transition-[padding] duration-300" style={{ paddingRight: `${insetRight}rem` }}>
      <Board live={!covered} className="fixed" />
      <div className="sheet @container flex min-h-full flex-col gap-8 pb-26 pt-6 sm:gap-10 sm:pb-30 sm:pt-8">
        <section aria-label="At the table" className="my-auto">
          <ul className="dealt flex flex-wrap justify-center gap-x-4 gap-y-5 sm:gap-x-7 sm:gap-y-7">
            {people.map((person, i) => <Seat key={person.id} person={person} i={i} />)}
            {people.length < 6 && <li className="arrive w-[clamp(6.2rem,14.5cqw,10.5rem)]" style={{ '--i': people.length } as CSSVars}><Invite code={code} /></li>}
          </ul>
        </section>
        <section aria-label="Things to do" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Go id="watch" title="Watch" live={watching.length > 0} onGo={onGo}>{watching.length > 0 ? `${list(watching)} ${watching.length === 1 && watching[0] !== 'You' ? 'is' : 'are'} watching` : 'Films and YouTube, in step'}</Go>
          <Go id="music" title="Listen" live={!!song} onGo={onGo}>{song ? `${snapshot?.playing ? 'On now' : 'Paused'}: ${song.title}` : 'One queue for everyone'}</Go>
          <Go id="games" title="Play" onGo={onGo}>Ten games, dealt to the room</Go>
          <Go id="study" title="Study" onGo={onGo}>A shared timer and your notes</Go>
        </section>
      </div>
    </div>
  )
}

/** Somebody's place: their card, and it hops when they react. */
function Seat({ person, i }: { person: HubMember; i: number }) {
  const card = useRef<HTMLSpanElement>(null)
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
    <li className="arrive w-[clamp(6.2rem,14.5cqw,10.5rem)]" style={{ '--i': i } as CSSVars}>
      {person.you ? <Link to={CLUB.card} title="Change your card" className="block rounded-xl outline-offset-4">{face}</Link> : face}
      <p className="mt-3 truncate text-center font-semibold">{person.you ? 'You' : person.name}</p>
    </li>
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
    <button type="button" onClick={() => void navigator.clipboard.writeText(inviteLink(code)).then(() => setState('copied'), () => setState('failed'))} className="block w-full rounded-xl outline-offset-4">
      <span className="lift relative opacity-80">
        <CardBack ink="#2b5145" />
        <span className="absolute inset-0 grid place-items-center"><span className="grid size-12 place-items-center rounded-full bg-press text-bone">{state === 'copied' ? <Check aria-hidden className="size-6" /> : <UserPlus aria-hidden className="size-6" />}</span></span>
      </span>
      <span role="status" className="mt-3 block text-center font-semibold">{state === 'copied' ? 'Link copied' : state === 'failed' ? code : 'Invite'}</span>
    </button>
  )
}

function Go({ id, title, live = false, onGo, children }: { id: ActivityId; title: string; live?: boolean; onGo: (activity: ActivityId) => void; children: ReactNode }) {
  const suit = ACTIVITY_SUITS[id]
  return (
    <button type="button" onClick={() => onGo(id)} className="dots keyed group relative flex min-h-18 items-center sm:min-h-30 sm:items-end justify-between gap-3 overflow-hidden rounded-[1.4rem] px-4 py-3 text-left text-press transition-[transform,box-shadow] duration-200 hover:-translate-y-1 active:translate-y-1 active:[--deep:0.06rem] sm:p-5" style={{ '--key': SUITS[suit].ink } as CSSVars}>
      <span className="min-w-0 flex-1">
        <span className="title flex items-center gap-2 text-[1.35rem] sm:text-[1.55rem]">{title}{live && <span aria-label="going on now" className="size-2.5 rounded-full bg-press" />}</span>
        <span className={cn('line-clamp-2 font-medium leading-snug', !live && 'max-sm:hidden')}>{children}</span>
      </span>
      <Pip suit={suit} className={cn('size-8 shrink-0 sm:size-10 sm:self-start transition-transform duration-300 group-hover:rotate-12 group-hover:scale-115')} />
    </button>
  )
}
