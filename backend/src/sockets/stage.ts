import type { Socket } from 'socket.io'

/**
 * Being on one of a room's pages: the film, the music, the study table.
 *
 * Opening one has to ask the database whether this person belongs there, and
 * anything can happen while it answers — the page is closed again, or opened
 * twice, or the connection goes. Each of those used to leave somebody counted
 * as present who was not, or gone who was still looking. The film, the music
 * and the study table each had their own copy of this, and the same gaps.
 */
export function stageDoor(
  socket: Socket,
  channel: (roomId: string) => string,
  may: (roomId: unknown) => Promise<string | null>,
) {
  /** Rooms where this socket has the page open. */
  const staged = new Set<string>()
  /** Rooms still being checked, and whether it should end up open: the last thing asked for wins. */
  const opening = new Map<string, { wanted: boolean }>()

  return {
    has: (roomId: string) => staged.has(roomId),

    /** True for the one call that actually opened it. */
    async open(roomId: string): Promise<boolean> {
      if (staged.has(roomId)) return false
      const already = opening.get(roomId)
      if (already) {
        already.wanted = true
        return false
      }

      const entry = { wanted: true }
      opening.set(roomId, entry)
      try {
        if (!(await may(roomId)) || !entry.wanted || !socket.connected) return false
        staged.add(roomId)
        await socket.join(channel(roomId))
        return staged.has(roomId)
      } finally {
        opening.delete(roomId)
      }
    },

    /** True if it was open, and is not any more. */
    close(roomId: string): boolean {
      const entry = opening.get(roomId)
      if (entry) entry.wanted = false
      if (!staged.delete(roomId)) return false
      void socket.leave(channel(roomId))
      return true
    },

    /** The connection has gone, and taken every page with it. */
    clear() {
      staged.clear()
    },
  }
}
