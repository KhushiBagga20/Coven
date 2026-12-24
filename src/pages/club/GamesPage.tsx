import { useNavigate, useSearchParams } from 'react-router-dom'

import { GAMES, gameById } from '@/components/coven/games'
import { spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CreateForm } from '@/features/club/DoorForms'
import { CardText, Faces, hereLine } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { CourtCard } from '@/features/deck/CourtCard'
import { dashboardPath } from '@/lib/routes'
import type { CSSVars } from '@/lib/utils'

/** The whole deck of games. They're played in a space, so choosing one asks where. */
export default function GamesPage() {
  const { rooms, create } = useClub()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const game = gameById(params.get('pick'))
  const spaces = [...rooms].sort((a, b) => b.online.length - a.online.length)
  const play = (roomId: string) => navigate(`${dashboardPath(roomId, 'games')}?game=${game!.id}`)

  return (
    <div className="sheet pb-16 pt-8 lg:pt-12">
      <h1 className="title title-xl">Pick a card</h1>
      <p className="mt-3 text-[1.1rem] text-mist">Then pick a space, and everyone in it is dealt in.</p>
      <ul className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {GAMES.map((entry, i) => (
          <li key={entry.id} className="arrive" style={{ '--i': i } as CSSVars}>
            <button type="button" onClick={() => setParams({ pick: entry.id }, { replace: true })} className="group block w-full rounded-xl text-left outline-offset-8">
              <span className="lift"><CourtCard court={entry.court} /></span>
              <CardText title={entry.title}>{entry.label}</CardText>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-14 max-w-[60ch] border-t border-line pt-6 text-mist">Chess and card games aren’t here yet. They need their rules written on the server first.</p>

      <Sheet open={!!game} onClose={() => setParams({}, { replace: true })} title={game?.title ?? ''} lead={game ? `${game.line} ${game.label}.` : undefined}>
        {game && (
          <div className="grid gap-8 sm:grid-cols-[12rem_1fr]">
            <span className="lift hidden self-start sm:block"><CourtCard court={game.court} /></span>
            {spaces.length === 0 ? (
              <div><p className="mb-6">You need a space to play in. Make one and you’ll go straight to the game.</p><CreateForm onCreate={async (input) => play((await create(input)).id)} /></div>
            ) : (
              <div>
                <h3 className="mb-2 font-semibold">Where are you playing?</h3>
                <ul className="-mx-3">
                  {spaces.map((room) => (
                    <li key={room.id}>
                      <button type="button" onClick={() => play(room.id)} className="flex w-full items-center gap-4 rounded-[1rem] px-3 py-2.5 text-left hover:bg-elevated">
                        <span className="w-10 shrink-0"><CourtCard court={spaceCourt(room.type, room.id)} /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{room.name}</span><span className="block text-mist">{hereLine(room) ?? 'Nobody in just now'}</span></span>
                        <Faces room={room} max={3} className="max-sm:hidden" />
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
