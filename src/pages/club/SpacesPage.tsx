import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { Counter, Die, Grain, Piece } from '@/components/coven/Pieces'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { SpaceTile } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { dashboardPath } from '@/lib/routes'

/* Uneven on purpose, and repeating every five, so a shelf of any length fills its rows. */
const SPANS = ['md:col-span-7 min-h-[27rem]', 'md:col-span-5 min-h-[27rem]', 'md:col-span-4 min-h-[22rem]', 'md:col-span-4 min-h-[22rem]', 'md:col-span-4 min-h-[22rem]']

export default function SpacesPage() {
  const { rooms, loading, error, reload, create, join, user } = useClub()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [making, setMaking] = useState(params.has('new'))
  const visits = useMemo(() => readVisits(user?.id), [user?.id])
  const spaces = useMemo(() => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)), [rooms, visits])
  const enter = (room: { id: string }) => navigate(dashboardPath(room.id))

  return (
    <>
      <header className="relative grid items-end gap-8 px-5 pb-9 pt-28 md:px-10 md:pb-14 md:pt-32 lg:grid-cols-[1fr_25rem]">
        <div>
          <h1 className="font-poster text-[clamp(3rem,9vw,8.5rem)]">Pull up a chair</h1>
          <p className="mt-4 max-w-[46ch] text-[1.05rem]">Your spaces stay exactly as you left them, with the door open to the people you gave a code.</p>
        </div>
        <JoinForm onJoin={async (code) => enter(await join(code))} className="rounded-[1.8rem] bg-butter-deep/45 p-5" />
      </header>

      <section className="min-h-[60svh] bg-cream px-3 py-3 pb-16 md:px-6 md:py-6">
      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-4 rounded-[1.5rem] bg-rose px-6 py-4 font-medium">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => void reload()} className="piece piece-ink min-h-11 rounded-2xl px-5 font-semibold">Try again</button>
        </div>
      )}

      {loading ? (
        <CovenLoader tone="lamp" line="Fetching your spaces…" className="min-h-96" />
      ) : (
        <div className="collage">
          {spaces.map((room, i) => (
            <SpaceTile key={room.id} room={room} i={i} big={i % 5 < 2} note={visits[room.id] ? `You were here ${ago(visits[room.id]!)}` : undefined} className={`col-span-12 sm:col-span-6 ${SPANS[i % 5]}`} />
          ))}
          <button type="button" onClick={() => setMaking(true)} className="tile tile-link deal col-span-12 flex min-h-[22rem] flex-1 flex-col justify-between bg-cobalt p-7 text-left text-chalk sm:col-span-6 md:col-span-4">
            <span className="font-poster relative z-10 text-[clamp(2.1rem,3.4vw,3.2rem)] text-butter">{spaces.length ? 'Start another' : 'Start the first one'}</span>
            <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax meet" aria-hidden className="tile-art absolute inset-x-0 bottom-0 h-[74%] w-full overflow-visible">
              <Counter x={96} y={226} tone="mint" stack={3} />
              <Piece kind="knight" x={214} y={236} tone="lilac" scale={1.35} />
              <Die x={318} y={244} tone="cream" scale={0.9} />
            </svg>
            <Grain />
          </button>
        </div>
      )}

      </section>

      <Sheet
        open={making}
        onClose={() => {
          setMaking(false)
          if (params.has('new')) setParams({}, { replace: true })
        }}
        title="Make a space"
        lead="It stays open after everyone’s gone home. You can change all of this later."
      >
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
    </>
  )
}
