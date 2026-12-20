import { Link } from 'react-router-dom'

import { SpaceArt, spaceLook } from '@/components/coven/SpaceArt'
import { JoinForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import type { Room } from '@/features/rooms/api'
import { CLUB } from '@/lib/routes'
import { cn } from '@/lib/utils'

/** Every space you belong to, to walk straight from this one into another. */
export function RoomList({ rooms, activeRoomId, onWalkIn, onJoin }: { rooms: Room[]; activeRoomId?: string; onWalkIn: (room: Room) => void; onJoin: (code: string) => Promise<Room> }) {
  return (
    <>
      <ul className="flex flex-col gap-3">
        {rooms.map((room) => {
          const active = room.id === activeRoomId
          const here = hereLine(room)
          return (
            <li key={room.id}>
              <button type="button" onClick={() => onWalkIn(room)} aria-current={active ? 'true' : undefined} className={cn('piece flex w-full items-center gap-3.5 rounded-[1.5rem] p-2.5 text-left', active ? 'piece-ink' : 'piece-cream')}>
                <span className="size-16 shrink-0 overflow-hidden rounded-[1.1rem]" style={{ background: spaceLook(room.type, room.id).ground }}><SpaceArt type={room.type} id={room.id} className="size-full" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[1.08rem] font-semibold">{room.name}</span>
                  <span className={cn('block text-[0.9rem]', active ? 'text-mist' : 'text-ink-soft')}>{active ? 'You’re here' : (here ?? 'Nobody in just now')}</span>
                </span>
                <Faces room={room} max={3} size="size-8" className="mr-1" />
              </button>
            </li>
          )
        })}
      </ul>
      <JoinForm onJoin={onJoin} className="mt-8" />
      <Link to={`${CLUB.spaces}?new`} className="piece piece-butter mt-6 flex min-h-13 items-center justify-center rounded-[1.3rem] font-semibold">Make a new space</Link>
    </>
  )
}
