import { Link } from 'react-router-dom'

import { spaceCourt } from '@/components/coven/kinds'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { JoinForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import { RoomSettings } from '@/features/dashboard/components/RoomSettings'
import { CourtCard } from '@/features/deck/CourtCard'
import type { Room, RoomChanges } from '@/features/rooms/api'
import { CLUB } from '@/lib/routes'
import type { SpacePanel } from './SpaceBar'

/** The two things worth a panel: this space, and the other ones. */
export function SpaceSheets({ panel, onClose, room, rooms, loading, selfId, onSave, onWalkIn, onJoin }: {
  panel: SpacePanel | null
  onClose: () => void
  room: Room
  rooms: Room[]
  loading: boolean
  selfId: string | undefined
  onSave: (changes: RoomChanges) => Promise<Room>
  onWalkIn: (room: Room) => void
  onJoin: (code: string) => Promise<Room>
}) {
  return (
    <>
      <Sheet side open={panel === 'space'} onClose={onClose} title="About this space" lead={room.ownerId === selfId ? 'It’s yours, so you can change any of this. Everyone in it sees what you change.' : undefined}>
        <RoomSettings room={room} selfId={selfId} onSave={onSave} />
      </Sheet>

      <Sheet side open={panel === 'switch'} onClose={onClose} title="Your spaces">
        {loading ? <CovenLoader line="Fetching your spaces" /> : (
          <ul className="mb-9">
            {rooms.map((entry) => (
              <li key={entry.id}>
                <button type="button" disabled={entry.id === room.id} onClick={() => onWalkIn(entry)} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-[1rem] px-3 py-2.5 text-left enabled:hover:bg-elevated">
                  <span className="w-11 shrink-0"><CourtCard court={spaceCourt(entry.type, entry.id)} /></span>
                  <span className="min-w-0 flex-1"><span className="title title-s block truncate pb-0.5">{entry.name}</span><span className="block text-mist">{entry.id === room.id ? 'You’re here' : (hereLine(entry) ?? 'Nobody in just now')}</span></span>
                  <Faces room={entry} max={3} size="size-8" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <JoinForm onJoin={onJoin} />
        <Link to={`${CLUB.home}?new`} className="btn mt-6 w-full">Make a new space</Link>
      </Sheet>

    </>
  )
}
