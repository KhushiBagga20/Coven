import { useEffect, useState } from 'react'

import { kindLabel, spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { useClub } from '@/features/club/useClubState'
import { CardBack, CourtCard } from '@/features/deck/CourtCard'
import { useGo } from '@/features/play/Curtain'
import { HandScreen, type HandItem } from '@/features/play/HandScreen'
import { fetchDiscoverable, type DiscoverableRoom } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'

/** What a creator's space would need from the server before it could be real. */
const PLANS = [
  { title: 'Roles', line: 'Hosts and moderators, beyond the one owner a space has today.', needs: 'roles on a membership, and checks on every action' },
  { title: 'Event nights', line: 'A date on the door, and a way to say you’re coming.', needs: 'an events table, replies and reminders' },
  { title: 'Going live', line: 'Bring a stream into the space and watch it together.', needs: 'a streaming provider’s API' },
  { title: 'A front page', line: 'Something to read before you join.', needs: 'a description on a space that non-members can see' },
]

export default function CommonsPage() {
  const { join } = useClub()
  const go = useGo()
  const [rooms, setRooms] = useState<DiscoverableRoom[] | null>(null)
  const [plans, setPlans] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetchDiscoverable()
      .then((found) => live && setRooms(found.filter((room) => room.visibility === 'open')))
      .catch((cause: unknown) => {
        if (!live) return
        setRooms([])
        setError(cause instanceof Error ? cause.message : 'Could not load open spaces')
      })
    return () => {
      live = false
    }
  }, [])

  const shown = [...(rooms ?? [])].sort((a, b) => b.onlineCount - a.onlineCount || b.memberCount - a.memberCount)

  async function enter(room: DiscoverableRoom) {
    if (busy) return
    if (room.joined) return go(dashboardPath(room.id))
    setBusy(room.id)
    setError(null)
    try {
      go(dashboardPath((await join(room.slug)).id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not get in')
      setBusy(null)
    }
  }

  if (rooms === null) return <CovenLoader line="Seeing who’s about" className="min-h-[80svh]" />

  const items: HandItem[] = shown.map((room) => ({
    id: room.id,
    title: room.name,
    action: busy === room.id ? 'Going in' : 'Walk in',
    onPick: () => void enter(room),
    line: <span>{room.onlineCount > 0 && <span className="mr-2 inline-flex items-center gap-2 text-chalk"><span aria-hidden className="lit" />{room.onlineCount} here now.</span>}{kindLabel(room.type)}, {room.memberCount === 1 ? '1 member' : `${room.memberCount} members`}{room.joined && ', and you’re one of them'}.</span>,
    card: <CourtCard court={spaceCourt(room.type, room.id)} />,
  }))
  if (items.length === 0) items.push({ id: 'none', title: 'None open yet', action: 'Make an open space', to: `${CLUB.home}?new`, line: 'Choose “Open” when you make a space and it’s listed here for everyone.', card: <CardBack /> })

  return (
    <>
      <HandScreen
        label="Open spaces"
        items={items}
        start={Math.floor(items.length / 2)}
        corner={<button type="button" onClick={() => setPlans(true)} className="btn btn-quiet text-mist">What’s next for creators</button>}
        note={error && <span role="alert" className="font-medium text-signal-bright">{error}</span>}
      />
      <Sheet open={plans} onClose={() => setPlans(false)} title="Planned for creators" lead="Creator spaces work today like any other. None of these exist yet, so none of them have a button.">
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {PLANS.map((plan) => <div key={plan.title}><dt className="title title-s">{plan.title}</dt><dd className="mt-1.5">{plan.line}</dd><dd className="mt-1 text-mist">Needs {plan.needs}.</dd></div>)}
        </dl>
      </Sheet>
    </>
  )
}
