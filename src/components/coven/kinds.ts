import { hashOf } from '@/features/avatar/codec'

/** The kinds of space the server knows, and what we call them. */
export const SPACE_KINDS = [
  { value: 'friends', label: 'Friends' },
  { value: 'gaming', label: 'Gaming crew' },
  { value: 'study', label: 'Study group' },
  { value: 'creator', label: 'Creator space' },
  { value: 'team', label: 'Project team' },
  { value: 'family', label: 'Family' },
  { value: 'couple', label: 'Couple' },
] as const

export const kindLabel = (type: string) => SPACE_KINDS.find((kind) => kind.value === type)?.label ?? 'Space'

/**
 * The print on a space's cover. Its kind picks the picture and its id picks one
 * of three inkings, so two friend groups look related and never identical.
 */
export function coverOf(type: string, id: string) {
  const kind = SPACE_KINDS.some((entry) => entry.value === type) ? type : 'friends'
  return `space-${kind}-${hashOf(id) % 3}`
}
