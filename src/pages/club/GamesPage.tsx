import { useNavigate, useSearchParams } from 'react-router-dom'

import { GAMES, gameById } from '@/components/coven/games'
import { coverOf } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { Sheet } from '@/components/coven/Sheet'
import { CreateForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { dashboardPath } from '@/lib/routes'
import type { CSSVars } from '@/lib/utils'

/**
 * The games cupboard. Games are played in a space, so choosing one asks where,
 * then opens it there with everybody who is in.
 */
export default function GamesPage() {
  const { rooms, create } = useClub()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const game = gameById(params.get('pick'))
  const pick = (id: string | null) => setParams(id ? { pick: id } : {}, { replace: true })
  const spaces = [...rooms].sort((a, b) => b.online.length - a.online.length)
  const play = (roomId: string) => navigate(`${dashboardPath(roomId, 'games')}?game=${game!.id}`)

  return (
    <div className="sheet pb-20">
      <header className="pb-10 pt-10 lg:pb-12 lg:pt-14">
        <h1 className="title title-xl">What are we playing?</h1>
        <p className="mt-5 max-w-[50ch] text-[1.15rem] text-mist">Pick one, then pick where. Everyone in that space gets dealt in.</p>
      </header>

      <ul className="rule grid grid-cols-2 gap-x-4 gap-y-10 pt-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {GAMES.map((entry, i) => (
          <li key={entry.id} className="arrive" style={{ '--i': i } as CSSVars}>
            <button type="button" onClick={() => pick(entry.id)} className="group block w-full rounded-[0.9rem] text-left outline-offset-8">
              <Print name={`game-${entry.id}`} className="aspect-[3/4]" eager={i < 4} />
              <span className="title title-m mt-3.5 block group-hover:text-ultra">{entry.title}</span>
              <span className="mt-1.5 block text-mist">{entry.label}</span>
            </button>
          </li>
        ))}
        <li className="col-span-2 flex flex-col justify-end rounded-[0.9rem] border-[1.5px] border-dashed border-chalk p-6 md:col-span-1 lg:col-span-2">
          <h2 className="title title-m">Not on the shelf yet</h2>
          <p className="mt-3 max-w-[46ch] text-mist">Chess and card games need their rules written on the server before anyone can sit down to them. They’ll get a print when they’re real.</p>
        </li>
      </ul>

      <Sheet open={!!game} onClose={() => pick(null)} title={game?.title ?? ''} lead={game ? `${game.line} ${game.label}.` : undefined}>
        {game && (
          <div className="grid gap-8 sm:grid-cols-[13rem_1fr]">
            <Print name={`game-${game.id}`} className="hidden aspect-[3/4] self-start sm:block" eager />
            {spaces.length === 0 ? (
              <div>
                <p className="mb-6">You need a space to play in. Make one and you’ll go straight to the game.</p>
                <CreateForm onCreate={async (input) => play((await create(input)).id)} />
              </div>
            ) : (
              <div>
                <h3 className="pb-3 font-semibold">Where are we playing?</h3>
                <ul>
                  {spaces.map((room) => (
                    <li key={room.id} className="hair">
                      <button type="button" onClick={() => play(room.id)} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-[0.9rem] px-3 py-3 text-left hover:bg-deep">
                        <Print name={coverOf(room.type, room.id)} className="h-14 w-18 shrink-0" />
                        <span className="min-w-0 flex-1"><span className="title title-s block truncate pb-0.5">{room.name}</span><span className="block text-mist">{hereLine(room) ?? 'Nobody in just now'}</span></span>
                        <Faces room={room} max={3} size="size-8" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
