import { Sheet } from '@/components/coven/Sheet'
import { RoomSettings } from '@/features/dashboard/components/RoomSettings'
import type { Room, RoomChanges } from '@/features/rooms/api'

/** This space's own page: its name, its code, who can come in, who's in it. */
export function AboutSpace({ open, onClose, room, selfId, onSave }: { open: boolean; onClose: () => void; room: Room; selfId: string | undefined; onSave: (changes: RoomChanges) => Promise<Room> }) {
  return (
    <Sheet side open={open} onClose={onClose} title="About this space" lead={room.ownerId === selfId ? 'It’s yours, so you can change any of this. Everyone in it sees what you change.' : undefined}>
      <RoomSettings room={room} selfId={selfId} onSave={onSave} />
    </Sheet>
  )
}
