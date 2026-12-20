import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { coverOf, kindLabel, SPACE_KINDS } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { CovenLoader, MobiusMark } from '@/components/mobius/Mobius'
import { useClub } from '@/features/club/useClubState'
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
  const navigate = useNavigate()
  const [rooms, setRooms] = useState<DiscoverableRoom[] | null>(null)
  const [kind, setKind] = useState<string | null>(null)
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

  const kinds = SPACE_KINDS.filter((entry) => rooms?.some((room) => room.type === entry.value))
  const shown = [...(rooms ?? [])].filter((room) => !kind || room.type === kind).sort((a, b) => b.onlineCount - a.onlineCount || b.memberCount - a.memberCount)

  async function enter(room: DiscoverableRoom) {
    if (room.joined) return navigate(dashboardPath(room.id))
    setBusy(room.id)
    setError(null)
    try {
      navigate(dashboardPath((await join(room.slug)).id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not get in')
      setBusy(null)
    }
  }

  return (
    <div className="sheet pb-20">
      <header className="grid items-center gap-x-14 gap-y-8 pb-12 pt-10 lg:grid-cols-[1fr_1.15fr] lg:pt-12">
        <div>
          <h1 className="title title-xl">The Commons</h1>
          <p className="mt-5 max-w-[42ch] text-[1.15rem] text-mist">Spaces with their doors open. Walk into any of them; nobody will ask for a code.</p>
        </div>
        <Print name="page-commons" className="aspect-[5/3]" eager />
      </header>

      <div className="rule pt-6">
        {kinds.length > 1 && (
          <div role="group" aria-label="Kind of space" className="mb-8 flex flex-wrap gap-2">
            {[{ value: null, label: 'Everything' }, ...kinds].map((entry) => (
              <button key={entry.label} type="button" aria-pressed={kind === entry.value} onClick={() => setKind(entry.value)} className="choice">{entry.label}</button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mb-6 font-medium text-signal-bright">{error}</p>}
        {rooms === null ? (
          <CovenLoader line="Seeing who’s about" />
        ) : shown.length === 0 ? (
          <div className="max-w-[54ch] py-6">
            <h2 className="title title-l">Every door is shut</h2>
            <p className="mt-4 text-mist">No space is open to everyone right now. Yours could be: choose “Open” when you make one.</p>
            <Link to={`${CLUB.spaces}?new`} className="btn btn-blue mt-6">Make an open space</Link>
          </div>
        ) : (
          <ul className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((room) => (
              <li key={room.id}>
                <button type="button" disabled={busy !== null} onClick={() => void enter(room)} className="group block w-full rounded-[0.9rem] text-left outline-offset-8">
                  <Print name={coverOf(room.type, room.id)} className="aspect-[5/4]" />
                  <span className="mt-3.5 flex items-start justify-between gap-4">
                    <span className="min-w-0">
                      <span className="title title-m block group-hover:text-ultra">{room.name}</span>
                      <span className="mt-1.5 block text-mist">{kindLabel(room.type)}, {room.memberCount === 1 ? '1 member' : `${room.memberCount} members`}{room.onlineCount > 0 && `, ${room.onlineCount} here`}</span>
                    </span>
                    <span className="btn btn-small shrink-0">{busy === room.id ? <MobiusMark label="Going in" /> : room.joined ? 'Open' : 'Join'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <section className="rule mt-20 grid gap-x-14 gap-y-8 pt-8 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="title title-l">Planned for creators</h2>
          <p className="mt-4 max-w-[36ch] text-mist">Creator spaces work today like any other. These parts are only plans, so none of them have a button.</p>
        </div>
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {PLANS.map((plan) => (
            <div key={plan.title} className="hair py-5">
              <dt className="title title-s">{plan.title}</dt>
              <dd className="mt-2">{plan.line}</dd>
              <dd className="mt-1 text-mist">Needs {plan.needs}.</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
