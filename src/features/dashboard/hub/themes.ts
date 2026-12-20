/**
 * The light in the clubhouse. Yours alone: everybody sees the same people round
 * the same table, each in the light they like. Stored as `sceneId`, the
 * preference the hub always had.
 */
export type RoomTheme = {
  id: string
  label: string
  wall: string
  /** What is painted on the wall behind everyone. */
  mural: string
  floor: [string, string]
  table: string
  rim: string
  lamp: string
  seats: [string, string]
  props: [string, string]
  /** Text set straight on the wall. */
  ink: string
}

export const ROOM_THEMES: RoomTheme[] = [
  { id: 'lamplight', label: 'Lamplight', wall: '#1d5560', mural: '#246470', floor: ['#2f7079', '#194a55'], table: '#4a5fc6', rim: '#2f3f92', lamp: '#f8df8b', seats: ['#f2a9c4', '#bfe8d2'], props: ['#f6efdc', '#171c44'], ink: '#fbf5e4' },
  { id: 'afternoon', label: 'Afternoon', wall: '#f8df8b', mural: '#f1d373', floor: ['#fcf8ec', '#68b9b3'], table: '#4257b8', rim: '#2f3f92', lamp: '#6b4187', seats: ['#f2a9c4', '#98a5ea'], props: ['#6b4187', '#fcf8ec'], ink: '#1b2050' },
  { id: 'dusk', label: 'Dusk', wall: '#98a5ea', mural: '#a9b4ef', floor: ['#e0d2f2', '#7482d4'], table: '#46295f', rim: '#2f1a43', lamp: '#f8df8b', seats: ['#bfe8d2', '#f8df8b'], props: ['#fcf8ec', '#35807f'], ink: '#1b2050' },
  { id: 'velvet', label: 'Velvet', wall: '#46295f', mural: '#52336d', floor: ['#6b4187', '#371f4c'], table: '#68b9b3', rim: '#35807f', lamp: '#f2a9c4', seats: ['#f8df8b', '#c6b9f0'], props: ['#c6b9f0', '#f8df8b'], ink: '#fbf5e4' },
]

export const findTheme = (id?: string | null) => ROOM_THEMES.find((theme) => theme.id === id) ?? ROOM_THEMES[0]!
