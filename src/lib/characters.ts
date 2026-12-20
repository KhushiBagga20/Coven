import { avatarFor, encodeAvatar } from '@/features/avatar/codec'
import type { Avatar } from '@/features/avatar/options'

/**
 * Who somebody is dressed as, in the shape the rest of the app passes around.
 *
 * `id` is the character's code: what presence carries, what portraits are
 * cached by, and everything needed to draw them. There is no roster to look it
 * up in.
 */
export type Character = { id: string; avatar: Avatar }

/** The first code that reads, or the character their id always gives them. */
export function characterFor(userId: string, ...codes: (string | null | undefined)[]): Character {
  const avatar = avatarFor(userId, ...codes)
  return { id: encodeAvatar(avatar), avatar }
}
