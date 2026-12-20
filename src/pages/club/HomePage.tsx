import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { GameArt } from '@/components/coven/GameArt'
import { GAMES } from '@/components/coven/games'
import { Card, Counter, Die, Grain, Hills, Piece } from '@/components/coven/Pieces'
import { Sheet } from '@/components/coven/Sheet'
import { SpaceArt, spaceLook } from '@/components/coven/SpaceArt'
import { MobiusMark } from '@/components/mobius/Mobius'
import { Portrait, Standing } from '@/features/avatar/Portrait'
import { EMOTES } from '@/features/avatar/options'
import type { CastMember } from '@/features/avatar/Cast'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { SpaceTile } from '@/features/club/SpaceTile'
import { useClub, type Person } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { fetchDiscoverable, type DiscoverableRoom } from '@/features/rooms/api'
import { usePointerTilt } from '@/hooks/usePointerTilt'
import { CLUB, dashboardPath } from '@/lib/routes'
import type { CSSVars } from '@/lib/utils'
import { canRender3D } from '@/lib/webgl'

const Cast = lazy(() => import('@/features/avatar/Cast'))

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name

/** The line over the door. It says what is true right now. */
function greeting(name: string, here: Person[], spaces: number) {
  if (here.length === 1) return `${first(here[0]!.name)}’s at the table.`
  if (here.length === 2) return `${first(here[0]!.name)} & ${first(here[1]!.name)} are in.`
  if (here.length > 2) return `${here.length} friends are in.`
  if (spaces === 0) return `Come on in, ${first(name)}.`
  return `The lamp’s on, ${first(name)}.`
}

export default function HomePage() {
  const { user, me, people, rooms, loading, error, reload, create, join } = useClub()
  const navigate = useNavigate()
  const tilt = usePointerTilt()
  const [making, setMaking] = useState(false)
  const [cue, setCue] = useState<{ who: string; id: number; key: number } | null>(null)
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
  /* Busiest first, then wherever you were last. */
  const ordered = useMemo(() => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)), [rooms, visits])
  const lively = ordered.find((room) => room.online.length > 0)
  const recent = useMemo(() => rooms.filter((room) => visits[room.id]).sort((a, b) => visits[b.id]! - visits[a.id]!).slice(0, 4), [rooms, visits])

  const cast = useMemo<CastMember[]>(() => {
    if (!me || !user) return []
    /* Around you, nudged so the group as a whole stays centred. */
    const spots: [number, number, number][] = [[1.12, -0.4, -0.3], [-1.1, -0.3, 0.3], [2.08, -0.85, -0.42]]
    const shift = [0, -0.55, 0, -0.5][Math.min(3, here.length)]!
    return [
      { id: user.id, avatar: me, at: [shift, 0.35], cue: cue?.who === user.id ? cue : null },
      ...here.slice(0, 3).map((person, i) => ({ id: person.id, avatar: person.avatar, at: [spots[i]![0] + shift, spots[i]![1]] as [number, number], turn: spots[i]![2], cue: cue?.who === person.id ? cue : null })),
    ]
  }, [me, user, here, cue])

  if (!user || !me) return null
  const enter = (room: { id: string }) => navigate(dashboardPath(room.id))

  return (
    <>
      <section className="relative isolate flex min-h-[max(40rem,100svh)] flex-col overflow-hidden">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 -z-20 size-full">
          <circle cx="1110" cy="300" r="250" fill="var(--color-butter)" />
          <g opacity="0.95">
            <g className="bob" style={{ '--bob': '9s' } as CSSVars}><Die x={846} y={212} scale={0.8} tone="cream" shadow={false} turn={-14} /></g>
            <g className="bob" style={{ '--bob': '11s', '--from': '5deg', '--to': '-3deg' } as CSSVars}><Card x={1366} y={250} scale={0.82} turn={17} suit="spade" shadow={false} /></g>
          </g>
        </svg>
        <Hills
          className="absolute inset-x-0 bottom-0 -z-10 h-[62%] w-full"
          fields={[
            { top: 130, lit: 'var(--color-lilac)', dark: 'var(--color-lavender)', phase: 0.4, columns: 20, rows: 7, wave: 42 },
            { top: 262, lit: 'var(--color-mint)', dark: 'var(--color-teal)', phase: 2.5, columns: 17, rows: 7, wave: 34 },
            { top: 398, lit: 'var(--color-peri-deep)', dark: 'var(--color-cobalt)', phase: 5.2, columns: 14, rows: 6, wave: 16 },
          ]}
        >
          <Piece kind="rook" x={196} y={318} tone="cream" scale={1.25} />
          <Piece kind="pawn" x={84} y={372} tone="plum" scale={1.1} />
        </Hills>
        <Grain className="-z-10" />

        <div className="relative z-10 px-5 pt-28 md:px-10 md:pt-32">
          <h1 className="font-poster max-w-[9.5ch] text-[clamp(3.3rem,9.4vw,9rem)] text-ink">{greeting(user.name, here, rooms.length)}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-3 md:mt-8">
            {lively ? (
              <Link to={dashboardPath(lively.id)} className="piece piece-butter inline-flex min-h-14 items-center gap-3 rounded-[1.4rem] px-7 text-[1.1rem] font-semibold">
                Join them in {lively.name} <ArrowRight aria-hidden className="size-5" />
              </Link>
            ) : ordered[0] ? (
              <Link to={dashboardPath(ordered[0].id)} className="piece piece-butter inline-flex min-h-14 items-center gap-3 rounded-[1.4rem] px-7 text-[1.1rem] font-semibold">
                Back to {ordered[0].name} <ArrowRight aria-hidden className="size-5" />
              </Link>
            ) : (
              <button type="button" onClick={() => setMaking(true)} className="piece piece-butter min-h-14 rounded-[1.4rem] px-7 text-[1.1rem] font-semibold">
                Make your first space
              </button>
            )}
            {ordered.length > 0 && (
              <button type="button" onClick={() => setMaking(true)} className="piece piece-cream min-h-14 rounded-[1.4rem] px-6 text-[1.05rem] font-semibold">
                New space
              </button>
            )}
          </div>
        </div>

        {/* You, and whoever is around. Press somebody and they say hello. */}
        <div className="absolute inset-x-0 bottom-0 z-0 h-[52%] md:left-[34%] md:h-[78%]">
          {canRender3D() ? (
            <ModelBoundary fallback={<Standing avatar={me} className="mx-auto h-full" />}>
              <Suspense fallback={null}>
                <Cast members={cast} tilt={tilt} width={here.length > 2 ? 4.3 : 3.5} height={2.7} eye={1.4} aim={1.06} onPick={(who) => setCue({ who, id: me.emote % EMOTES.length, key: Date.now() })} />
              </Suspense>
            </ModelBoundary>
          ) : (
            <Standing avatar={me} className="mx-auto h-full" />
          )}
        </div>
      </section>

      <section className="relative bg-cream px-3 pb-16 pt-3 md:px-6 md:pb-24 md:pt-6">
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-4 rounded-[1.5rem] bg-rose px-6 py-4 font-medium">
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => void reload()} className="piece piece-ink min-h-11 rounded-2xl px-5 font-semibold">Try again</button>
          </div>
        )}

        <div className="collage grid-flow-dense auto-rows-[minmax(9rem,auto)]">
          {loading ? (
            <div className="tile col-span-12 grid min-h-80 place-items-center bg-lilac text-[2.4rem] text-cobalt lg:col-span-8 lg:row-span-3"><MobiusMark label="Loading your spaces" /></div>
          ) : ordered[0] ? (
            <SpaceTile room={ordered[0]} big className="col-span-12 min-h-[26rem] md:col-span-7 md:row-span-3 lg:col-span-6" note={visits[ordered[0].id] ? `You were here ${ago(visits[ordered[0].id]!)}` : undefined} />
          ) : (
            <div className="tile col-span-12 flex min-h-[26rem] flex-col justify-between bg-butter p-7 md:col-span-7 md:row-span-3 lg:col-span-6">
              <SpaceArt type="friends" id="first" className="absolute inset-0 -z-10 size-full" />
              <h2 className="font-poster text-[clamp(2.3rem,4.6vw,4.4rem)]">Nothing on the table yet</h2>
              <div className="rounded-[1.6rem] bg-paper p-5"><JoinForm onJoin={async (code) => enter(await join(code))} /></div>
            </div>
          )}

          <AroundNow people={people} className="col-span-12 md:col-span-5 md:row-span-3 lg:col-span-3" />

          {ordered.slice(1, 3).map((room, i) => (
            <SpaceTile key={room.id} room={room} i={i + 1} className="col-span-6 min-h-72 md:col-span-6 lg:col-span-3 lg:row-span-3" />
          ))}

          <Link to={CLUB.games} className="tile tile-link col-span-12 min-h-64 bg-lagoon p-6 text-chalk md:col-span-8 md:p-7 lg:col-span-6 lg:row-span-2" style={{ '--focus': 'var(--color-ink)' } as CSSVars}>
            <h2 className="font-poster relative z-10 max-w-[7ch] text-[clamp(2rem,3.6vw,3.3rem)] text-butter">Deal something in</h2>
            <p className="relative z-10 mt-2 max-w-[18ch] text-[0.98rem] text-powder">{GAMES.length} games, all for the whole room.</p>
            <span className="tile-art absolute -bottom-10 right-3 flex md:right-6">
              {GAMES.slice(1, 4).map((game, i) => (
                <span key={game.id} className="tile -ml-8 block h-60 w-32 !rounded-[1.4rem] shadow-[-0.4rem_0.3rem_0_0_rgb(18_60_70/0.5)] sm:w-40" style={{ background: game.ground, transform: `rotate(${(i - 1) * 5}deg) translateY(${Math.abs(i - 1) * 14}px)` }}>
                  <GameArt id={game.id} className="size-full" />
                </span>
              ))}
            </span>
          </Link>

          <Link to={CLUB.wardrobe} className="tile tile-link col-span-6 min-h-64 bg-lavender p-6 md:col-span-4 lg:col-span-3 lg:row-span-2">
            <h2 className="font-poster relative z-10 text-[clamp(1.7rem,2.6vw,2.4rem)]">New hat, new you</h2>
            <Standing avatar={{ ...me, pose: 1 }} className="tile-art absolute -bottom-[38%] right-0 h-[125%]" />
          </Link>

          <div className="tile col-span-6 flex min-h-64 flex-col bg-paper p-5 md:col-span-6 lg:col-span-3 lg:row-span-2">
            <h2 className="font-poster text-[clamp(1.5rem,2.1vw,2rem)]">Lately</h2>
            {recent.length === 0 ? (
              <p className="mt-3 text-[0.95rem] text-ink-soft">Spaces you visit on this device show up here.</p>
            ) : (
              <ul className="mt-3 -mx-2">
                {recent.map((room) => (
                  <li key={room.id}>
                    <Link to={dashboardPath(room.id)} className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-lilac">
                      <span className="size-10 shrink-0 overflow-hidden rounded-[34%]" style={{ background: spaceLook(room.type, room.id).ground }}><SpaceArt type={room.type} id={room.id} className="size-full" /></span>
                      <span className="min-w-0"><span className="block truncate font-semibold">{room.name}</span><span className="block text-[0.85rem] text-ink-soft">{ago(visits[room.id]!)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <OpenDoors rooms={open} onEnter={async (slug) => enter(await join(slug))} className="col-span-12 md:col-span-6 lg:col-span-8" />

          {/* The server cannot hold an event yet, so this says so and does nothing else. */}
          <div className="tile col-span-12 min-h-52 border-[3px] border-dashed border-ink/25 p-6 md:col-span-6 lg:col-span-4">
            <h2 className="font-poster text-[clamp(1.5rem,2.1vw,2rem)]">Game night, Friday?</h2>
            <p className="mt-2.5 max-w-[34ch] text-[0.95rem] text-ink-soft">Planned events aren’t built yet. For now, send your space’s code and turn up.</p>
            <svg viewBox="0 0 200 90" aria-hidden className="absolute -bottom-1 right-2 h-24 opacity-60"><Counter x={60} y={78} tone="lilac" stack={2} shadow={false} /><Piece kind="pawn" x={150} y={84} tone="lilac" scale={0.6} shadow={false} /></svg>
          </div>
        </div>
      </section>

      <Sheet open={making} onClose={() => setMaking(false)} title="Make a space" lead="It stays open after everyone’s gone home. You can change all of this later.">
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
    </>
  )
}

function AroundNow({ people, className }: { people: Person[]; className: string }) {
  const here = people.filter((person) => person.at)
  const away = people.filter((person) => !person.at)
  return (
    <div className={`tile deal flex flex-col bg-ink p-6 text-chalk ${className}`} style={{ '--i': 1, '--here-ring': 'var(--color-ink)', '--focus': 'var(--color-butter)' } as CSSVars}>
      <h2 className="font-poster text-[clamp(1.8rem,2.6vw,2.5rem)] text-mint">Around now</h2>
      {people.length === 0 ? (
        <p className="mt-4 text-[0.98rem] text-mist">Nobody yet. People who share a space with you appear here, along with where they are.</p>
      ) : (
        <>
          {here.length === 0 && <p className="mt-3 text-[0.98rem] text-mist">Quiet just now. Go and sit somewhere; they’ll see you.</p>}
          <ul className="-mx-2 mt-4 flex flex-col gap-1">
            {here.slice(0, 6).map((person) => (
              <li key={person.id}>
                <Link to={dashboardPath(person.at!.id)} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-elevated">
                  <Portrait avatar={person.avatar} live className="size-13" />
                  <span className="min-w-0"><span className="block truncate text-[1.05rem] font-semibold">{person.name}</span><span className="block truncate text-[0.9rem] text-mist">in {person.at!.name}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          {away.length > 0 && (
            <div className="mt-auto pt-6">
              <p className="mb-2 text-[0.88rem] text-mist">Out just now</p>
              <span className="flex flex-wrap gap-1.5">{away.slice(0, 8).map((person) => <span key={person.id} title={person.name}><Portrait avatar={person.avatar} name={`${person.name}, away`} className="size-10 opacity-60" /></span>)}</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function OpenDoors({ rooms, onEnter, className }: { rooms: DiscoverableRoom[] | null; onEnter: (slug: string) => Promise<void>; className: string }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className={`tile bg-mint p-6 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-poster text-[clamp(1.8rem,2.8vw,2.6rem)]">Doors left open</h2>
        <Link to={CLUB.commons} className="rounded-lg font-semibold underline decoration-2 underline-offset-4">All of them</Link>
      </div>
      {rooms === null ? (
        <p className="mt-5 text-[1.6rem] text-lagoon"><MobiusMark label="Looking for open spaces" /></p>
      ) : rooms.length === 0 ? (
        <p className="mt-3 max-w-prose text-[0.98rem]">No open spaces you haven’t already joined. Make one and leave its door open.</p>
      ) : (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {rooms.slice(0, 4).map((room) => (
            <li key={room.id}>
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
                className="piece piece-cream flex w-full items-center gap-3.5 rounded-[1.4rem] p-2.5 text-left"
              >
                <span className="size-16 shrink-0 overflow-hidden rounded-[1.1rem]" style={{ background: spaceLook(room.type, room.id).ground }}><SpaceArt type={room.type} id={room.id} className="size-full" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[1.05rem] font-semibold">{room.name}</span><span className="block text-[0.9rem] text-ink-soft">{room.memberCount === 1 ? '1 member' : `${room.memberCount} members`}{room.onlineCount > 0 && `, ${room.onlineCount} here now`}</span></span>
                {busy === room.id ? <MobiusMark className="mr-2 text-[1.2rem]" /> : <ArrowRight aria-hidden className="mr-2 size-5" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 font-medium text-rose-deep">{error}</p>}
    </div>
  )
}

