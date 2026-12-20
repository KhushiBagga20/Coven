import { CLOTH, EYE_COLOURS, FIELDS, FIELD_ORDER, HAIR_COLOURS, SKINS, type Avatar, type Field, type Swatch } from './options'

/**
 * A character as a short string: `c1.` and one base-36 digit per field.
 *
 * Short matters. This is what presence carries when you walk into a space, in
 * a field the server caps at 80 characters, and it is what the account stores.
 * Being a plain string, it also doubles as a cache key for portraits.
 */
const PREFIX = 'c1.'

export function encodeAvatar(avatar: Avatar): string {
  return PREFIX + FIELD_ORDER.map((field) => avatar[field].toString(36)).join('')
}

/**
 * Reads a code, forgiving what it can: fields added since it was saved come
 * back as the first entry, and an entry this build has never heard of wraps
 * into one it has. Null only when it is not a character at all.
 */
export function decodeAvatar(code: string | null | undefined): Avatar | null {
  if (!code || !code.startsWith(PREFIX) || !/^[0-9a-z]+$/.test(code.slice(PREFIX.length))) return null
  const digits = code.slice(PREFIX.length)
  return fromPicker((field, index) => {
    const digit = digits[index]
    return digit === undefined ? 0 : parseInt(digit, 36) % FIELDS[field].length
  })
}

function fromPicker(pick: (field: Field, index: number) => number): Avatar {
  return Object.fromEntries(FIELD_ORDER.map((field, index) => [field, pick(field, index)])) as Avatar
}

function generator(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashOf(text: string) {
  let value = 2166136261
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619)
  return value >>> 0
}

/**
 * Somebody dressed at random, but dressed. Neighbouring clothes never come out
 * the same colour, and the "nothing" options stay common enough that a room
 * full of these does not look like a hat shop.
 */
export function randomAvatar(random: () => number = Math.random): Avatar {
  const avatar = fromPicker((field) => Math.floor(random() * FIELDS[field].length))
  if (random() < 0.45) avatar.hat = 0
  if (random() < 0.5) avatar.outer = 0
  if (random() < 0.45) avatar.extra = 0
  if (avatar.hair === 0 && random() < 0.7) avatar.hair = 1 + Math.floor(random() * (FIELDS.hair.length - 1))
  const taken = new Set<number>()
  for (const field of ['topColour', 'bottomColour', 'outerColour', 'hatColour', 'shoeColour'] as const) {
    while (taken.has(avatar[field])) avatar[field] = (avatar[field] + 1) % CLOTH.length
    taken.add(avatar[field])
  }
  return avatar
}

/**
 * Who somebody is before they have chosen: the same person always gets the
 * same character, on everyone's screen, with nothing stored.
 */
export function defaultAvatar(userId: string): Avatar {
  const avatar = randomAvatar(generator(hashOf(userId)))
  return { ...avatar, expression: avatar.expression % 3, pose: 0 }
}

/** The character to draw: the first code that reads, or the one they were born with. */
export function avatarFor(userId: string, ...codes: (string | null | undefined)[]): Avatar {
  for (const code of codes) {
    const avatar = decodeAvatar(code)
    if (avatar) return avatar
  }
  return defaultAvatar(userId)
}

const at = (swatches: Swatch[], index: number) => (swatches[index] ?? swatches[0]!).hex

/** Every colour a figure needs, resolved. */
export function paletteOf(avatar: Avatar) {
  return {
    skin: at(SKINS, avatar.skin),
    hair: at(HAIR_COLOURS, avatar.hairColour),
    eye: at(EYE_COLOURS, avatar.eyeColour),
    top: at(CLOTH, avatar.topColour),
    bottom: at(CLOTH, avatar.bottomColour),
    shoes: at(CLOTH, avatar.shoeColour),
    outer: at(CLOTH, avatar.outerColour),
    hat: at(CLOTH, avatar.hatColour),
    accessory: at(CLOTH, avatar.accessoryColour),
  }
}

/** Mixes two hex colours; used for shades that must follow a chosen colour. */
export function mix(a: string, b: string, amount: number) {
  const read = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const [from, to] = [read(a), read(b)]
  return '#' + from.map((v, i) => Math.round(v + (to[i]! - v) * amount).toString(16).padStart(2, '0')).join('')
}
