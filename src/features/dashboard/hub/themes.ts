import { INKS } from '@/features/print/inks'

/**
 * Which inks the table is printed in. Yours alone: everybody sees the same
 * people round it, each in the print they like. Stored as `sceneId`.
 */
export type RoomTheme = { id: string; label: string; ground: string; table: string; edge: string; shadow: string; seat: string; /** For text set straight on the ground. */ ink: string; things: string }

export const ROOM_THEMES: RoomTheme[] = [
  { id: 'blue', label: 'Blue table', ground: INKS.paper, table: INKS.blue, edge: '#141c8c', shadow: INKS.ink, seat: INKS.ink, ink: INKS.ink, things: INKS.card },
  { id: 'late', label: 'After dark', ground: INKS.ink, table: INKS.paper, edge: '#bdb18f', shadow: '#000000', seat: INKS.blue, ink: INKS.paper, things: INKS.blue },
  { id: 'red', label: 'Red table', ground: INKS.sage, table: INKS.red, edge: '#8e2415', shadow: INKS.ink, seat: INKS.ink, ink: INKS.ink, things: INKS.card },
  { id: 'reading', label: 'Reading room', ground: INKS.blue, table: INKS.card, edge: '#cfc4a0', shadow: '#0c1166', seat: INKS.ink, ink: INKS.paper, things: INKS.red },
]

export const findTheme = (id?: string | null) => ROOM_THEMES.find((theme) => theme.id === id) ?? ROOM_THEMES[0]!
