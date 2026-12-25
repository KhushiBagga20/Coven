import { BONE, CLOTH, CLOTH_NAMES, hashOf } from '@/features/deck/inks'

/**
 * Who somebody is: ten small choices, each a place in a list.
 *
 * A saved look stores positions in these lists, and so do the drawings in
 * `art/`, so the order never changes and they only ever grow at the end. No
 * list may pass 36, because each choice is one base-36 digit.
 */
export const POSES = ['Blazer', 'Open shirt', 'Arms folded', 'Making a point', 'Polka dots', 'Relaxed', 'Strutting', 'Button-up', 'Shorts and a blade', 'T-shirt', 'Knees up', 'On a rook', 'Kneeling', 'Crouching', 'Cross-legged', 'Wheelchair'] as const
/** The one sitting on something that isn't in the drawing. */
export const ON_A_ROOK = 11
export const HAIR = ['Bald', 'Short', 'Messy', 'Short curls', 'Quiff', 'Shaved sides', 'Wavy', 'Flat top', 'Mohawk', 'Spikes', 'Twists', 'Afro', 'Bantu knots', 'Cornrows', 'Bowl', 'Curtain', 'Shoulder length', 'Side sweep', 'Fringe', 'Bob', 'Long', 'Long with a fringe', 'Long curls', 'Big hair', 'Bun', 'Curly bun', 'Space buns', 'Headscarf', 'Side part', 'Tucked', 'Low bun', 'Nearly bald', 'Hijab', 'Turban', 'Beanie', 'Hat'] as const
export const FACES = ['Smiling', 'Calm', 'Sweet', 'Cheeky', 'Beaming', 'Grinning', 'Driven', 'Serious', 'Blank', 'Solemn', 'Suspicious', 'Unimpressed', 'Concerned', 'Tired', 'Eyes closed', 'Seen it all'] as const
export const BEARDS = ['None', 'Chin', 'Goatee', 'Circle', 'Full', 'Trimmed', 'Majestic', 'Handlebars', 'Pencil', 'Curled', 'Painter'] as const
export const GLASSES = ['None', 'Round', 'Thick round', 'Butterfly', 'Browline', 'Aviators', 'Browline shades', 'Dark shades', 'Eyepatch'] as const
export const DYES = [['Ink', '#241d1d'], ['Brown', '#6f4327'], ['Copper', '#c4622d'], ['Blonde', '#e3b75f'], ['Grey', '#a89e97'], ['Bone', BONE], ['Scarlet', '#d61a2c'], ['Blush', '#f0988f']] as const
export const SKINS = [['Fair', '#f7dcc4'], ['Light', '#ecbf97'], ['Medium', '#cf935f'], ['Tan', '#b3774a'], ['Brown', '#96603d'], ['Deep', '#7c4e34'], ['Paper', BONE]] as const

export const LOOK_FIELDS = {
  pose: POSES.length,
  back: CLOTH.length,
  top: CLOTH.length,
  legs: CLOTH.length,
  hair: HAIR.length,
  dye: DYES.length,
  face: FACES.length,
  beard: BEARDS.length,
  glasses: GLASSES.length,
  skin: SKINS.length,
} as const
export type LookField = keyof typeof LOOK_FIELDS
export type Look = Record<LookField, number>
const ORDER = Object.keys(LOOK_FIELDS) as LookField[]

/**
 * A look as a short string: `k1.` and one digit per choice.
 *
 * It travels with presence, and it is what the account stores. The server takes
 * `k1.` and 4 to 60 digits. Four digits is a card from before there were
 * people: its second and third are the colours it was dealt in.
 */
const PREFIX = 'k1.'
export const encodeLook = (look: Look) => PREFIX + ORDER.map((field) => look[field].toString(36)).join('')

/** An old card's colours, as the colour behind you. In the order the suits were in: red, bone, bone, ink. */
const SUIT_BACKS = [0, 1, 5, 3]

/** Null when it isn't a look, which includes the characters people had two versions ago. */
export function decodeLook(code: string | null | undefined, userId = ''): Look | null {
  if (!code || !/^k1\.[0-9a-z]{4,}$/.test(code)) return null
  const digits = [...code.slice(PREFIX.length)].map((digit) => parseInt(digit, 36))
  if (digits.length < ORDER.length) return { ...dealtLook(userId), back: SUIT_BACKS[digits[1]! % 4]!, top: digits[2]! % CLOTH.length }
  return Object.fromEntries(ORDER.map((field, i) => [field, digits[i]! % LOOK_FIELDS[field]])) as Look
}

/**
 * Somebody at random, who could walk into a party.
 *
 * What a person wears for their faith, a prosthetic or a wheelchair is theirs to
 * choose, so none of them is ever dealt.
 */
export function randomLook(random: () => number = Math.random): Look {
  const from = (list: readonly number[]) => list[Math.floor(random() * list.length)]!
  const upTo = (n: number) => Math.floor(random() * n)
  const top = upTo(CLOTH.length)
  /* Behind you and on you are never the same colour, so you stand out. */
  const back = (top + 1 + upTo(CLOTH.length - 1)) % CLOTH.length
  const hair = from(HAIR.map((_, i) => i).filter((i) => HAIR[i] !== 'Hijab' && HAIR[i] !== 'Turban'))
  return {
    pose: from([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14]),
    back,
    top,
    legs: upTo(CLOTH.length),
    hair,
    dye: from([0, 0, 0, 1, 1, 2, 3, 4, 6, 7]),
    face: upTo(8),
    beard: random() < 0.25 ? 1 + upTo(BEARDS.length - 1) : 0,
    glasses: random() < 0.35 ? 1 + upTo(GLASSES.length - 2) : 0,
    skin: upTo(6),
  }
}

/** Who somebody is before they choose: always the same, on everyone's screen, with nothing stored. */
export function dealtLook(userId: string): Look {
  let state = hashOf(userId)
  return randomLook(() => {
    state = Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9
    state ^= state >>> 13
    return (state >>> 0) / 4294967296
  })
}

/** The first code that reads, or who they were dealt. */
export function lookFor(userId: string, ...codes: (string | null | undefined)[]): Look {
  for (const code of codes) {
    const look = decodeLook(code, userId)
    if (look) return look
  }
  return dealtLook(userId)
}

/** "Curly bun, scarlet blazer": enough to say which one is you. */
export const describeLook = (look: Look) => `${HAIR[look.hair]}, ${CLOTH_NAMES[look.top].toLowerCase()} ${look.pose < 10 ? 'on top' : 'on top, sitting'}`

/**
 * The face people pull when something happens to them. Past the sixteen you can
 * choose, `heads.json` holds six more that are only ever reactions.
 */
const [LAUGHING, SMITTEN, AWE, RAGE, FEAR, UPSET] = [16, 17, 18, 19, 20, 21]
const REACTIONS: Record<string, number> = { wave: 4, heart: SMITTEN, laugh: LAUGHING, clap: 5, fire: 6, cry: UPSET, kiss: SMITTEN, mindblown: AWE, party: LAUGHING, shock: FEAR, cool: 3, sleepy: 14, angry: RAGE, facepalm: 11, thinking: 10, lovestruck: SMITTEN }
export const reactionFace = (emote: string): number | undefined => REACTIONS[emote]
export const SURPRISED = AWE
