import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { kindLabel, SPACE_KINDS, spaceCourt } from '@/components/coven/kinds'
import { CovenLoader, MobiusMark } from '@/components/mobius/Mobius'
import { CardText } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { CourtCard } from '@/features/deck/CourtCard'
import { SUITS } from '@/features/deck/inks'
import { Hand } from '@/features/play/Hand'
import { PageHero } from '@/features/play/PageHero'
import { fetchDiscoverable, type DiscoverableRoom } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'

/** What a creator's space would need from the server before it could be real. */
const PLANS = [
  { title: 'Roles', line: 'Hosts and moderators, beyond the one owner a space has today.', needs: 'roles on a membership, and checks on every action' },
  { title: 'Event nights', line: 'A date on the door, and a way to say you’re coming.', needs: 'an events table, replies and reminders' },
  { title: 'Going live', line: 'Bring a stream into the space and watch it together.', needs: 'a streaming provider’s API' },
  { title: 'A front page', line: 'Something to read before you join.', needs: 'a description on a space that non-members can see' },
]

const DOORS = (['study', 'creator', 'gaming'] as const).map((kind) => spaceCourt(kind, `${kind}-door`))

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
    <div className="sheet pb-16 pt-8 lg:pt-12">
      <PageHero title="Open spaces" lead="Anyone can walk into these. No code needed." ink={SUITS.clubs.ink} disc={SUITS.diamonds.ink} art={<Hand courts={DOORS} />} />
      {kinds.length > 1 && (
        <div role="group" aria-label="Kind of space" className="mt-7 flex flex-wrap gap-2">
          {[{ value: null, label: 'All' }, ...kinds].map((entry) => <button key={entry.label} type="button" aria-pressed={kind === entry.value} onClick={() => setKind(entry.value)} className="choice">{entry.label}</button>)}
        </div>
      )}
      {error && <p role="alert" className="mt-6 font-medium text-signal-bright">{error}</p>}
      {rooms === null ? <CovenLoader line="Seeing who’s about" /> : shown.length === 0 ? (
        <div className="stock note mx-auto mt-14 max-w-xl p-8 pt-10">
          <h2 className="title title-l">None open right now</h2>
          <p className="mt-3 max-w-[48ch] text-mist">Yours could be the first. Choose “Open” when you make a space and it’s listed here for everyone.</p>
          <Link to={`${CLUB.home}?new`} className="btn btn-main mt-6">Make an open space</Link>
        </div>
      ) : (
        <ul className="dealt mt-9 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {shown.map((room) => (
            <li key={room.id}>
              <button type="button" disabled={busy !== null} onClick={() => void enter(room)} className="group block w-full rounded-xl text-left outline-offset-8">
                <span className="lift"><CourtCard court={spaceCourt(room.type, room.id)} /></span>
                <CardText title={room.name}>{busy === room.id ? <><MobiusMark className="mr-2 inline" />Going in</> : [room.joined ? 'You’re a member' : kindLabel(room.type), room.onlineCount > 0 ? `${room.onlineCount} here now` : room.memberCount === 1 ? '1 member' : `${room.memberCount} members`].join(', ')}</CardText>
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-20 grid gap-x-14 gap-y-6 border-t border-line pt-8 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="title title-l"><span className="marked [--mark:var(--color-diamonds)]">Planned</span> for creators</h2>
          <p className="mt-3 max-w-[36ch] text-mist">Creator spaces work today like any other. None of these exist yet, so none of them have a button.</p>
        </div>
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {PLANS.map((plan) => <div key={plan.title}><dt className="title title-s">{plan.title}</dt><dd className="mt-1">{plan.line}</dd><dd className="mt-1 text-mist">Needs {plan.needs}.</dd></div>)}
        </dl>
      </section>
    </div>
  )
}
