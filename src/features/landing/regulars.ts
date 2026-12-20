import { FIELD_ORDER, type Avatar } from '@/features/avatar/options'

const nobody = Object.fromEntries(FIELD_ORDER.map((field) => [field, 0])) as Avatar
const regular = (id: string, look: Partial<Avatar>) => ({ id: `regular-${id}`, avatar: { ...nobody, ...look } })

/** The regulars: the same six on every visit. They are drawings, not members. */
export const REGULARS = [
  regular('a', { skin: 4, hair: 3, hairColour: 0, extra: 1, top: 3, topColour: 11, bottomColour: 5, shoes: 1, shoeColour: 5, idle: 3 }),
  regular('b', { skin: 1, hair: 2, hairColour: 9, top: 1, topColour: 5, bottom: 3, bottomColour: 5, hat: 2, hatColour: 5, shoeColour: 5, idle: 0, face: 2 }),
  regular('c', { skin: 5, hair: 8, hairColour: 0, outer: 2, outerColour: 1, top: 3, topColour: 5, bottomColour: 5, shoeColour: 4, idle: 1, expression: 1 }),
  regular('d', { skin: 3, hair: 4, hairColour: 0, top: 2, topColour: 0, bottomColour: 5, shoes: 1, shoeColour: 11, idle: 3, expression: 3 }),
  regular('e', { skin: 6, hair: 1, hairColour: 0, hat: 1, hatColour: 5, top: 0, topColour: 4, outer: 1, outerColour: 7, bottomColour: 5, shoeColour: 5, idle: 1 }),
  regular('f', { skin: 2, hair: 9, hairColour: 0, top: 4, topColour: 6, bottom: 1, bottomColour: 0, shoeColour: 5, idle: 0 }),
]
