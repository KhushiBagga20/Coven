import { createContext, useContext } from 'react'

/** What the space on screen says about its music. */
export type Seat = {
  roomId: string
  /** False while something with its own sound is on: a film, a fight. */
  enabled: boolean
  /** Whose voices the call is already playing, by connection. */
  onCall: string
}

export type MusicSeat = {
  sit: (seat: Seat) => void
  /** Whether you've asked not to hear it. Yours alone; the room carries on. */
  left: boolean
  setLeft: (left: boolean) => void
}

export const MusicSeatContext = createContext<MusicSeat | null>(null)

export function useMusicSeat() {
  const seat = useContext(MusicSeatContext)
  if (!seat) throw new Error('useMusicSeat needs MusicRoom above it')
  return seat
}

/**
 * The space whose music should be on at this address: the one you're in, or,
 * while you're changing how you look, the one you came from and are going back to.
 */
export function spaceHeard(pathname: string, from: unknown, card: string) {
  const at = pathname === card ? from : pathname
  const found = typeof at === 'string' ? /^\/dashboard\/([^/]+)/.exec(at)?.[1] : undefined
  return found ? decodeURIComponent(found) : null
}
