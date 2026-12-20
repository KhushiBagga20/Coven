import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { CreateForm, JoinForm } from '@/features/club/DoorForms'
import { SpaceCard } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { ago, readVisits } from '@/features/club/visits'
import { dashboardPath } from '@/lib/routes'

export default function SpacesPage() {
  const { rooms, loading, error, reload, create, join, user } = useClub()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [making, setMaking] = useState(params.has('new'))
  const visits = useMemo(() => readVisits(user?.id), [user?.id])
  const spaces = useMemo(() => [...rooms].sort((a, b) => b.online.length - a.online.length || (visits[b.id] ?? 0) - (visits[a.id] ?? 0)), [rooms, visits])
  const enter = (room: { id: string }) => navigate(dashboardPath(room.id))

  return (
    <div className="sheet pb-20">
      <header className="grid items-end gap-8 pb-10 pt-10 lg:grid-cols-[1fr_24rem] lg:pb-12 lg:pt-14">
        <div>
          <h1 className="title title-xl">Your spaces</h1>
          <p className="mt-5 max-w-[46ch] text-[1.15rem] text-mist">Each one stays just as you left it, for whoever has the code.</p>
        </div>
        <JoinForm onJoin={async (code) => enter(await join(code))} />
      </header>

      {error && (
        <div role="alert" className="mb-8 flex flex-wrap items-center gap-4 rounded-[0.9rem] border-[1.5px] border-signal-bright px-5 py-4">
          <span className="flex-1 font-medium">{error}</span>
          <button type="button" onClick={() => void reload()} className="btn btn-small">Try again</button>
        </div>
      )}

      <div className="rule pt-8">
        {loading ? (
          <CovenLoader line="Fetching your spaces" className="min-h-96" />
        ) : (
          <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {spaces.map((room, i) => <SpaceCard key={room.id} room={room} i={i} note={visits[room.id] ? `Last in ${ago(visits[room.id]!)}` : undefined} />)}
            <button type="button" onClick={() => setMaking(true)} className="group flex flex-col rounded-[0.9rem] text-left outline-offset-8">
              <span className="grid aspect-[5/4] w-full place-items-center rounded-[0.9rem] border-[1.5px] border-dashed border-chalk transition-colors group-hover:border-solid group-hover:bg-chalk group-hover:text-void">
                <Plus aria-hidden className="size-14" strokeWidth={1.2} />
              </span>
              <span className="title title-m mt-3.5 block">New space</span>
              <span className="mt-1.5 block text-mist">Takes a name and about ten seconds</span>
            </button>
          </div>
        )}
      </div>

      <Sheet
        open={making}
        onClose={() => {
          setMaking(false)
          if (params.has('new')) setParams({}, { replace: true })
        }}
        title="New space"
        lead="It stays open after everyone’s gone home. You can change any of this later."
      >
        <CreateForm onCreate={async (input) => enter(await create(input))} />
      </Sheet>
    </div>
  )
}
