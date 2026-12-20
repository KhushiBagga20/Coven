import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { coverOf, kindLabel } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader, MobiusMark } from '@/components/mobius/Mobius'
import { Standing } from '@/features/avatar/Portrait'
import type { Avatar } from '@/features/avatar/options'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import { useClub, type Person } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { fetchDiscoverable, type DiscoverableRoom, type Room } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name

/** The headline. It says what is true right now. */
function greeting(name: string, here: Person[], spaces: number) {
  if (here.length === 1) return `${first(here[0]!.name)} is at the table`
  if (here.length === 2) return `${first(here[0]!.name)} and ${first(here[1]!.name)} are at the table`
  if (here.length > 2) return `${here.length} friends are at the table`
  return spaces === 0 ? `Come in, ${first(name)}` : `Good to see you, ${first(name)}`
}

const WINDOWS = ['var(--color-ultra)', 'var(--color-gold)', 'var(--color-vermilion)', 'var(--color-sky)', 'var(--color-sage)']

/** One tall window in the front of the house, with somebody in it. */
function Window({ avatar, name, i, away = false, to }: { avatar: Avatar; name: string; i: number; away?: boolean; to?: string }) {
  const body = (
    <>
      <span className={cn('relative block aspect-[0.4] overflow-hidden rounded-full border-[1.5px] border-chalk', away && 'border-dashed')} style={{ background: away ? 'transparent' : WINDOWS[i % WINDOWS.length] }}>
        <Standing avatar={avatar} className={cn('absolute inset-x-[-30%] bottom-[5%] mx-auto h-[82%] w-[160%] max-w-none', away && 'opacity-30 grayscale')} />
      </span>
      <span className="mt-3 block truncate text-center font-semibold">{name}</span>
      <span className="block truncate text-center text-[0.95rem] text-mist">{away ? 'Out' : to ? 'Here now' : 'You'}</span>
    </>
  )
  const box = cn('arrive min-w-0 flex-1', i > 2 && 'max-sm:hidden')
  return to ? <Link to={to} className={cn(box, 'group rounded-3xl')} style={{ '--i': i } as CSSVars}>{body}</Link> : <div className={box} style={{ '--i': i } as CSSVars}>{body}</div>
}

export default function HomePage() {
  const { user, me, people, rooms, loading, error, reload, create, join } = useClub()
  const navigate = useNavigate()
  const [making, setMaking] = useState(false)
  const [open, setOpen] = useState<DiscoverableRoom[] | null>(null)
  const visits = useMemo(() => readVisits(user?.id), [user?.id])

  useEffect(() => {
    let live = true
    fetchDiscoverable()
      .then((found) => live && setOpen(found.filter((room) => !room.joined)))
      .catch(() => live && setOpen([]))
    return () => {
      live = false
    }
  }, [])

  const here = useMemo(() => people.filter((person) => person.at), [people])
  const away = useMemo(() => people.filter((person) => !person.at), [people])
  /* Busiest first, then wherever you were last. */
  const ordered = useMemo(() => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)), [rooms, visits])
  const lively = ordered.find((room) => room.online.length > 0)

  if (!user || !me) return null
  const enter = (room: { id: string }) => navigate(dashboardPath(room.id))
  const seats = Math.max(0, 4 - here.slice(0, 4).length)

  return (
    <div className="sheet">
      <section className="grid items-end gap-x-14 gap-y-10 pb-12 pt-10 lg:grid-cols-[1fr_1.1fr] lg:pb-16 lg:pt-14">
        <div className="lg:pb-16">
          <h1 className="title title-xl">{greeting(user.name, here, rooms.length)}</h1>
          <p className="mt-6 max-w-[40ch] text-[1.15rem] text-mist">
            {lively ? <>They’re in {lively.name}. Your chair’s still there.</> : rooms.length ? 'It’s quiet just now. Sit down somewhere and they’ll see you’re in.' : 'Make a space, send your friends the link, and it’s yours for as long as you want it.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {(lively ?? ordered[0]) && (
              <Link to={dashboardPath((lively ?? ordered[0])!.id)} className="btn btn-blue min-h-14 px-7 text-[1.1rem]">
                {lively ? 'Join them' : `Open ${ordered[0]!.name}`} <ArrowRight aria-hidden className="size-5" />
              </Link>
            )}
            <button type="button" onClick={() => setMaking(true)} className={cn('btn min-h-14 px-7 text-[1.1rem]', !ordered.length && !loading && 'btn-blue')}>
              <Plus aria-hidden className="size-5" /> New space
            </button>
          </div>
        </div>
        <div className="flex gap-3 sm:gap-4">
          <Window avatar={me} name={first(user.name)} i={0} />
          {here.slice(0, 4).map((person, i) => <Window key={person.id} avatar={person.avatar} name={first(person.name)} i={i + 1} to={dashboardPath(person.at!.id)} />)}
          {away.slice(0, seats).map((person, i) => <Window key={person.id} avatar={person.avatar} name={first(person.name)} i={here.length + i + 1} away />)}
        </div>
      </section>

      {error && (
        <div role="alert" className="mb-8 flex flex-wrap items-center gap-4 rounded-[0.9rem] border-[1.5px] border-signal-bright px-5 py-4">
          <span className="flex-1 font-medium">{error}</span>
          <button type="button" onClick={() => void reload()} className="btn btn-small">Try again</button>
        </div>
      )}

      <section aria-labelledby="yours">
        <div className="rule flex items-baseline justify-between gap-4 py-5">
          <h2 id="yours" className="title title-l">Your spaces</h2>
          <Link to={CLUB.spaces} className="link">All spaces</Link>
        </div>
        {loading ? (
          <CovenLoader line="Fetching your spaces" />
        ) : ordered.length === 0 ? (
          <div className="hair grid gap-8 py-8 md:grid-cols-2 md:items-center">
            <p className="max-w-[44ch] text-[1.1rem] text-mist">You don’t have any yet. If a friend has sent you a code, put it in here and you’ll be sitting with them.</p>
            <JoinForm onJoin={async (code) => enter(await join(code))} />
          </div>
        ) : (
          <ul>{ordered.slice(0, 5).map((room) => <SpaceRow key={room.id} room={room} visited={visits[room.id]} />)}</ul>
        )}
      </section>

      <section aria-labelledby="play" className="mt-16">
        <div className="rule flex items-baseline justify-between gap-4 py-5">
          <h2 id="play" className="title title-l">Play something</h2>
          <Link to={CLUB.games} className="link">All {GAMES.length} games</Link>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {GAMES.slice(0, 4).map((game) => (
            <li key={game.id}>
              <Link to={`${CLUB.games}?pick=${game.id}`} className="group block rounded-[0.9rem] outline-offset-8">
                <Print name={`game-${game.id}`} className="aspect-[3/4]" />
                <span className="title title-s mt-3 block group-hover:text-ultra">{game.title}</span>
                <span className="mt-1 block text-mist">{game.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="open" className="mb-16 mt-16">
        <div className="rule flex items-baseline justify-between gap-4 py-5">
          <h2 id="open" className="title title-l">Doors left open</h2>
          <Link to={CLUB.commons} className="link">The Commons</Link>
        </div>
        {open === null ? <p className="py-4 text-2xl"><MobiusMark label="Looking for open spaces" /></p> : open.length === 0 ? (
          <p className="hair max-w-[60ch] py-6 text-mist">There aren’t any open spaces you haven’t joined. Make one and choose “Open”, and it’ll be listed here for everyone else.</p>
        ) : (
          <OpenList rooms={open.slice(0, 4)} onEnter={async (slug) => enter(await join(slug))} />
        )}
      </section>

      <Sheet open={making} onClose={() => setMaking(false)} title="New space" lead="It stays open after everyone’s gone home. You can change any of this later.">
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
    </div>
  )
}

/** A space as a line in the programme. */
function SpaceRow({ room, visited }: { room: Room; visited?: number }) {
  const here = hereLine(room)
  return (
    <li className="hair">
      <Link to={dashboardPath(room.id)} className="group -mx-3 flex items-center gap-4 rounded-[0.9rem] px-3 py-3.5 transition-colors hover:bg-deep sm:gap-7">
        <Print name={coverOf(room.type, room.id)} className="h-16 w-20 shrink-0 sm:h-20 sm:w-28" />
        <span className="min-w-0 flex-1">
          <span className="title title-m block truncate pb-1">{room.name}</span>
          <span className="block truncate text-mist">{kindLabel(room.type)}{visited ? `, last in ${ago(visited)}` : ''}</span>
        </span>
        {here && <span className="hidden font-semibold text-emerald-600 sm:block">{here}</span>}
        <Faces room={room} max={4} className="hidden md:flex" />
        <ArrowRight aria-hidden className="size-6 shrink-0 transition-transform group-hover:translate-x-1.5" />
      </Link>
    </li>
  )
}

export function OpenList({ rooms, onEnter }: { rooms: DiscoverableRoom[]; onEnter: (slug: string) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  return (
    <>
      <ul className="grid gap-x-10 md:grid-cols-2">
        {rooms.map((room) => (
          <li key={room.id} className="hair flex items-center gap-4 py-3.5">
            <Print name={coverOf(room.type, room.id)} className="h-16 w-20 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="title title-s block truncate pb-1">{room.name}</span>
              <span className="block text-mist">{room.memberCount === 1 ? '1 member' : `${room.memberCount} members`}{room.onlineCount > 0 && `, ${room.onlineCount} here`}</span>
            </span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(room.id)
                setError(null)
                try {
                  await onEnter(room.slug)
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : 'Could not get in')
                  setBusy(null)
                }
              }}
              className="btn btn-small"
            >
              {busy === room.id ? <MobiusMark label="Going in" /> : 'Join'}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-3 font-medium text-signal-bright">{error}</p>}
    </>
  )
}
