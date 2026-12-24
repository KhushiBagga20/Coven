import type { GameId } from '@/components/coven/games'
import { isGameId } from '@/components/coven/games'
import { GameWall } from '@/features/party/wall/GameWall'

export type { GameId }

/** The shelf, inside a space: the same wall as the Games page, except it knows who's here and what's already on. */
export function GamePicker({ live, liveLabel, liveBy, members, onPick }: {
  live: string | null
  liveLabel: string | null
  liveBy: string | null
  members: { id: string; name: string }[]
  onPick: (id: GameId) => void
}) {
  const people = members.length
  return (
    <GameWall people={people} live={isGameId(live) && liveLabel ? { id: live, label: liveLabel, by: liveBy } : null} onPick={onPick}>
      {people > 1 ? `${people} of you are here.` : 'Just you so far.'}
    </GameWall>
  )
}
