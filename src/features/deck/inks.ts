/** The four-colour deck. Real ones exist, so players can tell suits apart at a glance; so do we. */
export const SUITS = {
  hearts: { name: 'Hearts', ink: '#ff7fae' },
  diamonds: { name: 'Diamonds', ink: '#ff6038' },
  clubs: { name: 'Clubs', ink: '#ffc83d' },
  spades: { name: 'Spades', ink: '#8f9bff' },
} as const
export type Suit = keyof typeof SUITS
export const SUIT_ORDER = Object.keys(SUITS) as Suit[]

export const BONE = '#f7ecd4'
export const FELT = '#0e211b'
export const PRESS = '#0b1713'
/** What a robe can be cut from: the suits, plus three that belong to nobody. */
export const CLOTH = ['#ff7fae', '#ff6038', '#ffc83d', '#8f9bff', '#7fd6a4', '#f7ecd4', '#1f5c4a'] as const
export const CLOTH_NAMES = ['Pink', 'Tomato', 'Yellow', 'Periwinkle', 'Mint', 'Bone', 'Bottle'] as const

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
