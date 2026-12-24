import { useMemo } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { kindLabel, spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { CardText, SpaceCard } from '@/features/club/SpaceTile'
import { useClub, type Person } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { CardBack, CourtCard } from '@/features/deck/CourtCard'
import { Face } from '@/features/deck/Face'
import { SUITS } from '@/features/deck/inks'
import { Disc } from '@/features/play/Disc'
import type { Room } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'
import type { CSSVars } from '@/lib/utils'

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name
const DECK = 'dealt grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'

/**
 * Home is your hand: whoever is in right now, then every space you hold.
 */
export default function HomePage() {
  const { user, people, rooms, loading, error, reload, create, join } = useClub()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const making = params.has('new')
  const visits = useMemo(() => readVisits(user?.id), [user?.id])
  const enter = (room: { id: string }) => navigate(dashboardPath(room.id))

  /* Busiest first, then wherever you were last. */
  const spaces = useMemo(() => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)), [rooms, visits])
  const lively = spaces.find((room) => room.online.length > 0)
  if (!user) return null

  return (
    <div className="sheet pb-16 pt-8 lg:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <h1 className="title title-xl">{lively ? 'You’re in' : 'Your move'}, {first(user.name)}</h1>
        {spaces.length > 0 && <JoinForm onJoin={async (code) => enter(await join(code))} className="w-full max-w-sm" />}
      </header>

      {error && <p role="alert" className="panel mt-8 flex flex-wrap items-center gap-4 px-5 py-4 font-medium text-signal-bright"><span className="flex-1">{error}</span><button type="button" onClick={() => void reload()} className="btn btn-small">Try again</button></p>}

      {loading ? <CovenLoader line="Dealing your spaces" className="min-h-96" /> : spaces.length === 0 ? (
        <section className="panel mt-8 grid items-center gap-x-12 gap-y-10 p-7 sm:p-10 md:grid-cols-[1fr_1.1fr]">
          <div aria-hidden className="fan mx-auto h-72 w-full [--card:9.5rem] [--n:3]">{(['friends', 'gaming', 'creator'] as const).map((kind, i) => <span key={kind} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={spaceCourt(kind, `${kind}-sample`)} /></span></span>)}</div>
          <div>
            <h2 className="title title-l">Start with a space</h2>
            <p className="mt-3 max-w-[42ch] text-mist">It’s a private table for you and whoever you send the link to. It stays there after everyone’s gone.</p>
            <button type="button" onClick={() => setParams({ new: '' })} className="btn btn-main mt-6"><Plus aria-hidden className="size-5" /> New space</button>
            <JoinForm onJoin={async (code) => enter(await join(code))} className="mt-8 border-t border-line pt-6" />
          </div>
        </section>
      ) : (
        <>
          {lively && <Lively room={lively} people={people.filter((person) => person.at?.id === lively.id)} />}
          <section aria-labelledby="yours" className="mt-12">
            <h2 id="yours" className="title title-l mb-6"><span className="marked [--mark:var(--color-hearts)]">Your spaces</span></h2>
            <div className={DECK}>
              {spaces.map((room, i) => <SpaceCard key={room.id} room={room} i={i} note={visits[room.id] ? `Last in ${ago(visits[room.id]!)}` : kindLabel(room.type)} />)}
              <button type="button" onClick={() => setParams({ new: '' })} className="group block rounded-xl text-left outline-offset-8">
                <span className="lift relative"><CardBack /><span className="absolute inset-0 grid place-items-center"><span className="grid size-14 place-items-center rounded-full bg-press text-bone"><Plus aria-hidden className="size-7" /></span></span></span>
                <CardText title="New space">Takes ten seconds</CardText>
              </button>
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="play" className="mt-16">
        <div className="mb-6 flex items-baseline justify-between gap-4"><h2 id="play" className="title title-l"><span className="marked [--mark:var(--color-spades)]">Play something</span></h2><Link to={CLUB.games} className="link">All {GAMES.length} games</Link></div>
        <div className={DECK}>
          {GAMES.slice(0, 5).map((game) => (
            <Link key={game.id} to={`${CLUB.games}?pick=${game.id}`} className="group block rounded-xl outline-offset-8 last:max-lg:hidden">
              <span className="lift"><CourtCard court={game.court} /></span>
              <CardText title={game.title}>{game.label}</CardText>
            </Link>
          ))}
        </div>
      </section>

      <Sheet open={making} onClose={() => setParams({}, { replace: true })} title="New space">
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
    </div>
  )
}

/** The space with people in it, big enough that you can't miss it. */
function Lively({ room, people }: { room: Room; people: Person[] }) {
  const court = spaceCourt(room.type, room.id)
  const names = people.map((person) => first(person.name))
  const line = names.length === 0 ? 'Somebody’s in there now' : names.length === 1 ? `${names[0]} is in there now` : names.length === 2 ? `${names[0]} and ${names[1]} are in there now` : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more are in there now`
  return (
    <section aria-label="Happening now" className="panel relative isolate mt-8 flex items-center gap-6 overflow-hidden rounded-[1.75rem] p-5 sm:gap-12 sm:p-0 sm:pl-14">
      <Disc ink={SUITS[court.suit].ink} className="absolute -left-20 top-1/2 -z-10 w-52 -translate-y-1/2 sm:-left-10 sm:w-[25rem]" />
      <span aria-hidden className="w-24 shrink-0 -rotate-6 sm:-mb-16 sm:mt-7 sm:w-48"><span className="lift"><CourtCard court={court} /></span></span>
      <div className="min-w-0 flex-1 sm:py-10 sm:pl-24 sm:pr-10">
        <h2 className="title title-l line-clamp-2 pb-1">{room.name}</h2>
        <p className="mt-1.5 flex items-baseline gap-2.5 text-[1.05rem] text-mist"><span aria-hidden className="size-2.5 shrink-0 rounded-full bg-mint" />{line}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link to={dashboardPath(room.id)} className="btn btn-main">Join them <ArrowRight aria-hidden className="size-5" /></Link>
          <span className="flex gap-2 max-sm:hidden">{people.slice(0, 6).map((person) => <Face key={person.id} card={person.card} name={person.name} className="size-11" />)}</span>
        </div>
      </div>
    </section>
  )
}
