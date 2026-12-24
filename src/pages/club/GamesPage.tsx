import { useSearchParams } from 'react-router-dom'

import { GAMES, gameById } from '@/components/coven/games'
import { spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CreateForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { CourtCard } from '@/features/deck/CourtCard'
import { useGo } from '@/features/play/Curtain'
import { HandScreen } from '@/features/play/HandScreen'
import { dashboardPath } from '@/lib/routes'

/** Every game, as one hand. They're played in a space, so choosing one asks where. */
export default function GamesPage() {
  const { rooms, create } = useClub()
  const go = useGo()
  const [params, setParams] = useSearchParams()
  const game = gameById(params.get('pick'))
  const spaces = [...rooms].sort((a, b) => b.online.length - a.online.length)
  const play = (roomId: string) => go(`${dashboardPath(roomId, 'games')}?game=${game!.id}`)

  return (
    <>
      <HandScreen
        label="Games"
        start={5}
        items={GAMES.map((entry) => ({
          id: entry.id,
          title: entry.title,
          line: <span>{entry.line} <span className="whitespace-nowrap text-dusk">{entry.label}.</span></span>,
          action: 'Play this',
          onPick: () => setParams({ pick: entry.id }, { replace: true }),
          card: <CourtCard court={entry.court} />,
        }))}
      />
      <Sheet open={!!game} onClose={() => setParams({}, { replace: true })} title={spaces.length ? 'Where are you playing?' : 'You’ll need a space'} lead={game ? (spaces.length ? `${game.title} is for the whole space, so everyone in it is dealt in.` : `Make one and you’ll go straight into ${game.title}.`) : undefined}>
        {game && (spaces.length === 0 ? <CreateForm onCreate={async (input) => play((await create(input)).id)} /> : (
          <ul className="-mx-3">
            {spaces.map((room) => (
              <li key={room.id}>
                <button type="button" onClick={() => play(room.id)} className="group flex w-full items-center gap-4 rounded-[0.9rem] px-3 py-2.5 text-left hover:bg-elevated">
                  <span className="w-11 shrink-0"><span className="lift"><CourtCard court={spaceCourt(room.type, room.id)} /></span></span>
                  <span className="min-w-0 flex-1"><span className="title title-s block truncate pb-0.5">{room.name}</span><span className="block text-mist">{hereLine(room) ?? 'Nobody in just now'}</span></span>
                  <Faces room={room} max={3} className="max-sm:hidden" />
                </button>
              </li>
            ))}
          </ul>
        ))}
      </Sheet>
    </>
  )
}
