import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { useClub, type Person } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { CardBack, CourtCard } from '@/features/deck/CourtCard'
import { Face } from '@/features/people/Face'
import { useGo } from '@/features/play/Curtain'
import { HandScreen, type HandItem } from '@/features/play/HandScreen'
import type { Room } from '@/features/rooms/api'
import { dashboardPath } from '@/lib/routes'

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name

/** The first card in the middle of the hand, and the rest dealt out either side of it. */
function fromTheMiddle<T>(list: T[]) {
  const hand: T[] = []
  list.forEach((entry, i) => (i % 2 ? hand.unshift(entry) : hand.push(entry)))
  return { hand, start: Math.floor(list.length / 2) }
}

/** Your spaces, held as a hand. Whichever has people in it is already up. */
export default function HomePage() {
  const { user, people, rooms, loading, error, reload, create, join } = useClub()
  const go = useGo()
  const [params, setParams] = useSearchParams()
  const making = params.has('new')
  const [joining, setJoining] = useState(false)
  const visits = useMemo(() => readVisits(user?.id), [user?.id])
  const enter = (room: { id: string }) => go(dashboardPath(room.id))
  const make = () => setParams({ new: '' })

  /* Busiest when you arrived, then wherever you were last. Not re-sorted as people come and go: cards shouldn't move under your hand. */
  const ids = rooms.map((room) => room.id).sort().join()
  const order = useMemo(
    () => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)).map((room) => room.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, visits],
  )
  if (!user) return null
  if (loading) return <CovenLoader line="Dealing your spaces" className="min-h-[80svh]" />

  const spaces = order.flatMap((id) => rooms.find((room) => room.id === id) ?? [])
  const { hand, start } = fromTheMiddle(spaces)
  const items: HandItem[] = hand.map((room) => ({
    id: room.id,
    title: room.name,
    to: dashboardPath(room.id),
    action: room.online.length > 0 ? 'Join them' : 'Go in',
    line: <Status room={room} people={people.filter((person) => person.at?.id === room.id)} last={visits[room.id]} />,
    card: <CourtCard court={spaceCourt(room.type, room.id)} />,
  }))
  items.push({
    id: 'new',
    title: spaces.length ? 'New space' : 'Your move',
    action: 'Make a space',
    onPick: make,
    line: spaces.length ? 'A private table for whoever you send the link to.' : `A space is a private table for you and whoever you send the link to, ${first(user.name)}. It stays there after everyone’s gone.`,
    card: <span className="relative block"><CardBack /><span className="absolute inset-0 grid place-items-center"><span className="grid size-16 place-items-center rounded-full bg-press text-bone"><Plus aria-hidden className="size-8" /></span></span></span>,
  })

  return (
    <>
      <HandScreen
        key={spaces.length === 0 ? 'empty' : 'hand'}
        label="Your spaces"
        items={items}
        start={start}
        corner={<button type="button" onClick={() => setJoining(true)} className="btn">Join with a code</button>}
        note={error && <span role="alert" className="flex items-center gap-4 font-medium text-signal-bright">{error}<button type="button" onClick={() => void reload()} className="btn btn-small">Try again</button></span>}
      />
      <Sheet open={making} onClose={() => setParams({}, { replace: true })} title="New space">
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
      <Sheet open={joining} onClose={() => setJoining(false)} title="Join with a code" lead="Whoever made the space can find it under About this space.">
        <JoinForm onJoin={async (code) => enter(await join(code))} />
      </Sheet>
    </>
  )
}

function Status({ room, people, last }: { room: Room; people: Person[]; last?: number }) {
  if (room.online.length === 0) return <>Nobody in just now{last ? `. You were last here ${ago(last)}` : ''}.</>
  const names = people.map((person) => first(person.name))
  const who = names.length === 0 ? 'Somebody’s' : names.length === 1 ? `${names[0]} is` : names.length === 2 ? `${names[0]} and ${names[1]} are` : `${names[0]}, ${names[1]} and ${names.length - 2} more are`
  return (
    <span className="flex items-center gap-x-3 gap-y-1.5 text-chalk max-sm:flex-col">
      {people.length > 0 ? <span className="flex -space-x-2">{people.slice(0, 5).map((person) => <Face key={person.id} look={person.look} className="size-9 rounded-[28%] ring-2 ring-void" />)}</span> : <span aria-hidden className="lit" />}
      {who} in there now
    </span>
  )
}
