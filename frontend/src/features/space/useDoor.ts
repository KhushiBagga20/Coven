import { useCallback, useState } from 'react'

import type { Room, RoomChanges } from '@/features/rooms/api'

const KEY = 'coven.noInvite'
const read = (): string[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export type Door = {
  /** Shut by the owner: nobody new gets in. */
  closed: boolean
  /** Every seat is taken. */
  full: boolean
  /** Whether the empty place at the table is showing. */
  inviting: boolean
  /** You put the empty place away, only for yourself. */
  hidden: boolean
  /** It's yours, and its server knows how to close it. */
  yours: boolean
  setClosed: (closed: boolean) => void
  setHidden: (hidden: boolean) => void
  problem: string | null
}

/**
 * Who can still come in, and whether to show the empty place that asks them.
 *
 * Closing is the owner's, and the server holds everyone to it. Anybody else
 * can only put the empty place out of their own sight.
 */
export function useDoor(room: Room | undefined, selfId: string | undefined, here: number, save: (id: string, changes: RoomChanges) => Promise<Room>): Door {
  const [away, setAway] = useState(read)
  const [problem, setProblem] = useState<string | null>(null)
  const id = room?.id ?? ''
  const closed = room?.closed ?? false
  /* The list of members is from when the page opened, so somebody new may only show up as being here. */
  const full = room?.seats != null && Math.max(room.members.length, here) >= room.seats
  const hidden = away.includes(id)
  const setHidden = useCallback((next: boolean) => {
    setAway((current) => {
      const kept = [...current.filter((one) => one !== id), ...(next ? [id] : [])]
      try {
        localStorage.setItem(KEY, JSON.stringify(kept))
      } catch {
        /* Not remembered past this visit. */
      }
      return kept
    })
  }, [id])
  const setClosed = useCallback((next: boolean) => {
    setProblem(null)
    save(id, { closed: next }).catch((cause: unknown) => setProblem(cause instanceof Error ? cause.message : 'That didn’t save'))
  }, [id, save])
  return { closed, full, hidden, inviting: !closed && !full && !hidden, yours: !!room && room.ownerId === selfId && room.closed !== undefined, setClosed, setHidden, problem }
}
