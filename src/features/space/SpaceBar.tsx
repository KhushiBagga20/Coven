import { useState } from 'react'
import { ArrowLeft, Clapperboard, Copy, Dices, Ellipsis, GraduationCap, LogOut, MessageCircle, Mic, MicOff, Music4, Settings2, SquareStack, UsersRound } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link } from 'react-router-dom'

import type { HubMember } from '@/features/space/Table'
import { ACTIVITY_SUITS } from '@/features/deck/activities'
import { SUITS } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import type { ActivityId } from '@/features/dashboard/hub/activities'
import { Face } from '@/features/deck/Face'
import { menuBox, menuItem } from '@/features/club/Rail'
import type { useMeshCall } from '@/features/room-panel/useMeshCall'
import type { Room } from '@/features/rooms/api'
import { CLUB, inviteLink } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PLACES: { id: ActivityId | null; label: string; icon: typeof Dices }[] = [
  { id: null, label: 'Table', icon: UsersRound },
  { id: 'watch', label: 'Watch', icon: Clapperboard },
  { id: 'music', label: 'Listen', icon: Music4 },
  { id: 'games', label: 'Play', icon: Dices },
  { id: 'study', label: 'Study', icon: GraduationCap },
]

export type SpacePanel = 'space' | 'switch'

/**
 * The one bar a space has.
 *
 * Where you are, what else the room can do, who is here, and how to talk to
 * them: always in the same place, whatever is going on underneath. Activities
 * fill the space below it and bring no toolbars of their own for any of this.
 */
export function SpaceBar({ room, people, activity, live, onGo, call, talkOpen, unread, onTalk, onPanel, onLeave }: {
  room: Room
  people: HubMember[]
  activity: ActivityId | null
  /** Activities with something going on in them right now. */
  live: Partial<Record<ActivityId, boolean>>
  onGo: (activity: ActivityId | null) => void
  call: ReturnType<typeof useMeshCall>
  talkOpen: boolean
  unread: number
  onTalk: () => void
  onPanel: (panel: SpacePanel) => void
  onLeave: () => void
}) {
  const [copied, setCopied] = useState(false)
  const onCall = call.status === 'live'
  const invite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(room.slug))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      /* No clipboard: the space's own page shows the code to copy by hand. */
      onPanel('space')
    }
  }

  return (
    <>
      <header className="fixed left-(--rail) right-0 top-0 z-[145] flex h-(--bar) items-center gap-2 bg-void pl-2 pr-3 min-[900px]:pl-6 min-[900px]:pr-4">
        <Link to={CLUB.home} aria-label="Leave, and go home" title="Home" className="btn btn-icon btn-quiet min-[900px]:hidden">
          <ArrowLeft aria-hidden className="size-5" />
        </Link>
        <h1 className="title title-s min-w-0 truncate pb-0.5 max-[899px]:flex-1 min-[900px]:max-w-[calc(50vw-21rem)]">{room.name}</h1>

        <nav aria-label="In this space" className="absolute left-1/2 hidden -translate-x-1/2 gap-0.5 rounded-[1.1rem] bg-abyss p-1 min-[900px]:flex">
          {PLACES.map(({ id, label }) => {
            const suit = id && ACTIVITY_SUITS[id]
            const on = activity === id
            return (
              <button key={label} type="button" onClick={() => onGo(id)} aria-current={on ? 'page' : undefined} className={cn('relative flex h-10 items-center gap-2 rounded-[0.85rem] px-3 font-semibold transition-colors lg:px-4', on ? 'text-press' : 'text-mist hover:bg-deep hover:text-chalk')} style={on ? { background: suit ? SUITS[suit].ink : 'var(--color-chalk)' } : undefined}>
                {suit && <span style={on ? undefined : { color: SUITS[suit].ink }}><Pip suit={suit} className="size-4" /></span>}
                {label}
                {id && live[id] && !on && <span aria-label="going on now" className="absolute right-1 top-1 size-2.5 rounded-full border-2 border-abyss bg-mint" />}
              </button>
            )
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {activity !== null && <span className="mr-1 hidden items-center 2xl:flex" aria-label={`${people.length} here`}>
            {people.slice(0, 5).map((person, i) => <span key={person.id} className={cn(i > 0 && 'ml-1')} style={{ zIndex: 5 - i }}><Face card={person.character.card} name={person.name} className="size-9" /></span>)}
            {people.length > 5 && <span className="ml-1.5 font-semibold">+{people.length - 5}</span>}
          </span>}
          <button type="button" onClick={() => (onCall ? call.leave() : void call.join(true))} disabled={call.status === 'requesting'} aria-pressed={onCall} title={call.status === 'denied' ? 'Your browser is blocking the microphone' : onCall ? 'Leave voice' : call.othersOnCall ? `${call.othersOnCall} talking. Join them` : 'Talk out loud'} className={cn('btn btn-small max-sm:size-11 max-sm:px-0', onCall && '[--key:var(--color-mint)] text-press')}>
            {onCall ? <Mic aria-hidden className="size-[1.15rem]" /> : <MicOff aria-hidden className="size-[1.15rem]" />}
            <span className="max-sm:sr-only">{onCall ? 'On voice' : call.status === 'requesting' ? 'Asking' : call.othersOnCall ? `Voice, ${call.othersOnCall}` : 'Voice'}</span>
          </button>
          <button type="button" onClick={onTalk} aria-pressed={talkOpen} className={cn('btn btn-small relative max-sm:size-11 max-sm:px-0', talkOpen && 'btn-ink')}>
            <MessageCircle aria-hidden className="size-[1.15rem]" />
            <span className="max-sm:sr-only">Chat</span>
            {unread > 0 && !talkOpen && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-hearts px-1 text-[0.75rem] font-bold text-press">{unread > 9 ? '9+' : unread}<span className="sr-only"> unread</span></span>}
          </button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label="More" className="btn btn-icon btn-quiet"><Ellipsis aria-hidden className="size-6" /></DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={10} className={menuBox}>
                <DropdownMenu.Item onSelect={(event) => { event.preventDefault(); void invite() }} className={menuItem}><Copy aria-hidden className="size-5" /> {copied ? 'Invite link copied' : 'Copy invite link'}</DropdownMenu.Item>
                <DropdownMenu.Item onSelect={() => onPanel('space')} className={menuItem}><Settings2 aria-hidden className="size-5" /> About this space</DropdownMenu.Item>
                <DropdownMenu.Separator className="hair my-1.5" />
                <DropdownMenu.Item onSelect={() => onPanel('switch')} className={cn(menuItem, 'min-[900px]:hidden')}><SquareStack aria-hidden className="size-5" /> Go to another space</DropdownMenu.Item>
                <DropdownMenu.Item onSelect={onLeave} className={menuItem}><LogOut aria-hidden className="size-5" /> Leave the room</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>

      <nav aria-label="In this space" className="fixed inset-x-0 bottom-0 z-[134] flex h-(--tabs) gap-0.5 bg-abyss px-1.5 pb-[env(safe-area-inset-bottom)] pt-1.5 min-[900px]:hidden">
        {PLACES.map(({ id, label, icon: Icon }) => {
          const suit = id && ACTIVITY_SUITS[id]
          const on = activity === id
          return (
            <button key={label} type="button" onClick={() => onGo(id)} aria-current={on ? 'page' : undefined} className={cn('relative mb-1.5 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[0.9rem] text-[0.8rem] font-semibold', on ? 'text-press' : 'text-mist')} style={on ? { background: suit ? SUITS[suit].ink : 'var(--color-chalk)' } : undefined}>
              {suit ? <span style={on ? undefined : { color: SUITS[suit].ink }}><Pip suit={suit} className="size-[1.3rem]" /></span> : <Icon aria-hidden className="size-[1.3rem]" strokeWidth={2} />}{label}
              {id && live[id] && !on && <span className="absolute right-[24%] top-1.5 size-2.5 rounded-full border-2 border-abyss bg-mint" />}
            </button>
          )
        })}
      </nav>
    </>
  )
}
