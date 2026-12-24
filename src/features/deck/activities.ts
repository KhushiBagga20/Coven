import type { ActivityId } from '@/features/dashboard/hub/activities'
import type { Suit } from './inks'

/** Each thing a space can do has a suit, and wears it everywhere: tabs, tables, loaders. */
export const ACTIVITY_SUITS: Record<ActivityId, Suit> = { watch: 'hearts', music: 'diamonds', games: 'spades', study: 'clubs' }
