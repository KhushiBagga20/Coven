import { lookFor, encodeLook, type Look } from '@/features/people/look'

/**
 * Who somebody is at the table, in the shape the rest of the app passes around.
 * `id` is the look’s code, which is what presence carries.
 */
export type Character = { id: string; look: Look }

/** The first code that reads, or who their id always deals them. */
export function characterFor(userId: string, ...codes: (string | null | undefined)[]): Character {
  const look = lookFor(userId, ...codes)
  return { id: encodeLook(look), look }
}
