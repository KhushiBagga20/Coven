import { GAMES, type Game, type GameId } from '@/components/coven/games'
import { CourtCard } from '@/features/deck/CourtCard'
import { HandScreen } from '@/features/play/HandScreen'

export type { GameId }

/**
 * The shelf, inside a space. The same hand as the Games page, except it knows
 * how many of you there are: what you can play now comes first, and a game
 * that's already going is the card that's up when you sit down.
 */
export function GamePicker({ live, liveLabel, liveBy, members, onPick }: {
  live: string | null
  liveLabel: string | null
  liveBy: string | null
  members: { id: string; name: string }[]
  onPick: (id: GameId) => void
}) {
  const people = members.length
  const now = GAMES.filter((game) => game.lo <= people && game.hi >= people)
  const hand = [...now, ...GAMES.filter((game) => !now.includes(game))]
  const on = hand.findIndex((game) => game.id === live)
  return (
    <HandScreen
      key={live ?? 'shelf'}
      label="What are we playing?"
      start={on < 0 ? 0 : on}
      chooser={live ? undefined : { label: 'Choose for us', among: now.length }}
      items={hand.map((game) => ({
        id: game.id,
        title: game.title,
        card: <CourtCard court={game.court} />,
        line: game.id === live
          ? <span className="flex items-center gap-2.5 text-chalk"><span aria-hidden className="lit" />{liveLabel} is on. {liveBy ?? 'Somebody here'} started it.</span>
          : <span>{game.line}{!now.includes(game) && <span className="block text-chalk">{needs(game, people)}</span>}</span>,
        action: game.id === live ? 'Join in' : now.includes(game) ? 'Play this' : 'Have a look',
        onPick: () => onPick(game.id),
      }))}
    />
  )
}

const needs = (game: Game, people: number) => (people < game.lo ? `Needs ${game.lo - people === 1 ? 'one more person' : `${game.lo - people} more people`}.` : `Takes ${game.hi} at most.`)
