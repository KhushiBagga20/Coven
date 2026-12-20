import { useCallback, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import type { User } from '@/features/auth/api'
import { avatarFor } from '@/features/avatar/codec'
import type { Avatar } from '@/features/avatar/options'
import type { Room } from '@/features/rooms/api'
import type { Present } from '@/features/rooms/usePresence'
import { usePresenceWatch } from '@/features/rooms/usePresenceWatch'
import { useRooms } from '@/features/rooms/useRooms'

/** Somebody you share a space with. There is no friends list; this is it. */
export type Person = {
  id: string
  name: string
  avatar: Avatar
  /** The space they are standing in right now, if any. */
  at: Room | null
  /** How many spaces you have in common. */
  shared: number
}

/**
 * Everything the club's pages know, in one place and fetched once.
 *
 * Held by the shell rather than by each page, so going from Home to Spaces and
 * back neither refetches nor forgets who is online. All of it is real: spaces
 * from the API, people from their member lists, "here now" from presence.
 */
export function useClubState(user: User | null) {
  const club = useRooms()
  const { rooms, setOnline } = club
  const [roster, setRoster] = useState<Record<string, Present[]>>({})

  const onPresence = useCallback(
    (roomId: string, present: Present[]) => {
      setRoster((current) => ({ ...current, [roomId]: present }))
      setOnline(roomId, present.map((person) => person.userId))
    },
    [setOnline],
  )
  /* Listening only. Being on Home does not put you in anybody's room. */
  const watched = useMemo(() => rooms.map((room) => room.id).sort(), [rooms])
  usePresenceWatch(watched, onPresence)

  const people = useMemo<Person[]>(() => {
    const found = new Map<string, Person>()
    for (const room of rooms) {
      const here = new Map((roster[room.id] ?? []).map((person) => [person.userId, person]))
      for (const member of room.members) {
        if (member.id === user?.id) continue
        const present = here.get(member.id)
        const known = found.get(member.id)
        if (known) {
          known.shared += 1
          if (!known.at && room.online.includes(member.id)) known.at = room
          if (present?.characterId) known.avatar = avatarFor(member.id, present.characterId)
        } else {
          found.set(member.id, {
            id: member.id,
            name: member.name,
            avatar: avatarFor(member.id, present?.characterId, member.avatar),
            at: room.online.includes(member.id) ? room : null,
            shared: 1,
          })
        }
      }
    }
    return [...found.values()].sort((a, b) => Number(!!b.at) - Number(!!a.at) || b.shared - a.shared || a.name.localeCompare(b.name))
  }, [rooms, roster, user?.id])

  const me = useMemo(() => (user ? avatarFor(user.id, user.avatar) : null), [user])
  return { ...club, people, user, me }
}

export type ClubState = ReturnType<typeof useClubState>
export const useClub = () => useOutletContext<ClubState>()
