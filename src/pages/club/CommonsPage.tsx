import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Counter, Grain, Hills, Piece } from '@/components/coven/Pieces'
import { SpaceArt, SPACE_KINDS, spaceLook } from '@/components/coven/SpaceArt'
import { CovenLoader, MobiusMark } from '@/components/mobius/Mobius'
import { useClub } from '@/features/club/useClubState'
import { fetchDiscoverable, type DiscoverableRoom } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

/** What a creator's space would need from the server before it could be real. */
const BLUEPRINTS = [
  { title: 'Roles', line: 'Hosts and moderators, beyond the one owner a space has today.', needs: 'Roles on a membership, and checks on every room action.' },
  { title: 'Event nights', line: 'A date on the door, and a way to say you’re coming.', needs: 'An events table, replies, and reminders.' },
  { title: 'Going live', line: 'Bring a stream into the space and watch it together.', needs: 'A streaming provider’s API. Watch already plays YouTube and direct links.' },
  { title: 'A front page', line: 'Something to read before you join: who it’s for, what goes on.', needs: 'A description and cover on a space, readable by non-members.' },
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
    <>
      <section className="relative isolate overflow-hidden px-5 pb-40 pt-28 md:px-10 md:pb-64 md:pt-32">
        <h1 className="font-poster max-w-[10ch] text-[clamp(3rem,9vw,8.5rem)]">The common ground</h1>
        <p className="mt-4 max-w-[44ch] text-[1.05rem]">Spaces with their doors open. Walk into any of them; nobody will ask for a code.</p>
        <Hills className="absolute inset-x-0 bottom-0 -z-10 h-[78%] w-full" height={560} fields={[
          { top: 250, lit: 'var(--color-pistachio)', dark: 'var(--color-mint-deep)', phase: 1.5, columns: 19, rows: 6, wave: 46 },
          { top: 400, lit: 'var(--color-lagoon)', dark: 'var(--color-teal-deep)', phase: 4.1, columns: 16, rows: 5, wave: 24 },
        ]}>
          <Piece kind="meeple" x={980} y={300} tone="plum" scale={1.1} />
          <Piece kind="meeple" x={1090} y={330} tone="butter" scale={1.5} />
          <Piece kind="meeple" x={1214} y={318} tone="cobalt" scale={1.2} />
          <Counter x={812} y={350} tone="rose" stack={2} />
        </Hills>
      </section>

      <section className="bg-cream px-3 py-10 md:px-6">
        {kinds.length > 1 && (
          <div role="group" aria-label="Kind of space" className="mb-6 flex flex-wrap gap-2 px-1">
            {[{ value: null, label: 'Everything' }, ...kinds].map((entry) => (
              <button key={entry.label} type="button" aria-pressed={kind === entry.value} onClick={() => setKind(entry.value)} className={cn('piece min-h-11 rounded-full px-5 font-semibold', kind === entry.value ? 'piece-ink' : 'piece-cream')}>
                {entry.label}
              </button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mb-5 rounded-[1.5rem] bg-rose px-6 py-4 font-medium">{error}</p>}

        {rooms === null ? (
          <CovenLoader tone="lamp" line="Seeing who’s about…" />
        ) : shown.length === 0 ? (
          <div className="rounded-[2.25rem] bg-paper p-8 md:p-12">
            <h2 className="font-poster text-[clamp(1.8rem,3.4vw,3rem)]">Every door is shut</h2>
            <p className="mt-3 max-w-[52ch] text-ink-soft">No space is open to everyone right now. Yours could be: choose “Open” when you make one.</p>
            <Link to={`${CLUB.spaces}?new`} className="piece piece-butter mt-6 inline-flex min-h-12 items-center rounded-[1.2rem] px-6 font-semibold">Make an open space</Link>
          </div>
        ) : (
          <ul className="collage">
            {shown.map((room, i) => {
              const look = spaceLook(room.type, room.id)
              return (
                <li key={room.id} className="col-span-12 sm:col-span-6 lg:col-span-4">
                  <button type="button" disabled={busy !== null} onClick={() => void enter(room)} className="tile tile-link deal flex min-h-80 w-full flex-col justify-between p-5 text-left" style={{ background: look.ground, color: look.type, '--i': i } as CSSVars}>
                    <SpaceArt type={room.type} id={room.id} className="tile-art absolute inset-x-0 bottom-0 -z-10 h-[86%] w-full origin-bottom" />
                    <Grain className="-z-10" />
                    <span><span className="font-poster block text-[clamp(1.6rem,2.4vw,2.2rem)]">{room.name}</span><span className="mt-1.5 block font-medium">{look.name}</span></span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-ink px-3.5 py-1.5 text-[0.85rem] font-semibold text-chalk">{room.memberCount === 1 ? '1 member' : `${room.memberCount} members`}{room.onlineCount > 0 && `, ${room.onlineCount} here`}</span>
                      <span className="rounded-full bg-butter px-4 py-1.5 text-[0.9rem] font-semibold text-ink">{busy === room.id ? <MobiusMark label="Going in" /> : room.joined ? 'Go in' : 'Join'}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="bg-ink px-5 py-16 text-chalk md:px-10 md:py-24">
        <h2 className="font-poster max-w-[14ch] text-[clamp(2.2rem,5vw,4.4rem)] text-lavender">On the drawing board for creators</h2>
        <p className="mt-4 max-w-[60ch] text-mist">You can make a creator space today, and it works like any other. These parts are only plans. None of them exist yet, so none of them have a button.</p>
        <dl className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {BLUEPRINTS.map((plan) => (
            <div key={plan.title} className="border-t-[3px] border-dashed border-line pt-5">
              <dt className="font-poster text-[1.7rem]">{plan.title}</dt>
              <dd className="mt-2 max-w-[48ch]">{plan.line}</dd>
              <dd className="mt-2 max-w-[48ch] text-[0.92rem] text-mist">Needs: {plan.needs}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}
