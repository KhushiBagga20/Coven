export const BONE = '#f5eee1'
export const PRESS = '#0c0a0a'
export const RED = '#d61a2c'

/**
 * Two reds and two blacks, as on any deck.
 *
 * Hearts and diamonds would look the same if colour were all they had, so each
 * suit also has its own card: `stock` is the card and its border, `field` is
 * the panel the figure stands in. `ink` is the suit out in the interface, and
 * `on` is what can be read on top of it. `look` is what the card maker calls it,
 * because the suit itself isn't drawn on a card.
 */
export const SUITS = {
  hearts: { look: 'Red, bone edge', ink: RED, on: BONE, stock: BONE, field: RED },
  diamonds: { look: 'Bone, red edge', ink: RED, on: BONE, stock: RED, field: BONE },
  clubs: { look: 'Bone, black edge', ink: BONE, on: PRESS, stock: '#1b1616', field: BONE },
  spades: { look: 'Black, bone edge', ink: BONE, on: PRESS, stock: BONE, field: '#1b1616' },
} as const
export type Suit = keyof typeof SUITS
export const SUIT_ORDER = Object.keys(SUITS) as Suit[]

/** What a robe can be cut from. A saved card stores a position in here, so the order never changes. */
export const CLOTH = [RED, BONE, '#e9a83a', '#1b1616', '#f0988f', '#a09088', '#6d0f1a'] as const
export const CLOTH_NAMES = ['Scarlet', 'Bone', 'Gold', 'Ink', 'Blush', 'Smoke', 'Wine'] as const

export function mix(a: string, b: string, amount: number) {
  const read = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const [from, to] = [read(a), read(b)]
  return '#' + from.map((v, i) => Math.round(v + (to[i]! - v) * amount).toString(16).padStart(2, '0')).join('')
}

export function hashOf(text: string) {
  let value = 2166136261
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return value >>> 0
}

/** A robe the same colour as the panel behind it would disappear. */
export const clashes = (suit: number, cloth: number) => CLOTH[cloth] === SUITS[SUIT_ORDER[suit]!].field
