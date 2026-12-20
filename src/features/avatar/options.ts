/**
 * Everything a COVEN character can be.
 *
 * One table drives the whole system: the studio's shelves, the code a
 * character is saved as, the randomiser and the 3D figure all read it. To add
 * a hat, add it to the end of `HATS`, then draw it in `parts/Hats.tsx`. Always
 * at the end: a saved character stores positions in these lists.
 */

export type Swatch = { name: string; hex: string }

export const SKINS: Swatch[] = [
  { name: 'Porcelain', hex: '#f8dcc9' },
  { name: 'Sand', hex: '#f0c5a4' },
  { name: 'Honey', hex: '#dda37c' },
  { name: 'Amber', hex: '#bd7f58' },
  { name: 'Chestnut', hex: '#93603f' },
  { name: 'Cocoa', hex: '#6a4130' },
  { name: 'Periwinkle', hex: '#aab6f2' },
  { name: 'Sea glass', hex: '#9fd5c3' },
]

export const HAIR_COLOURS: Swatch[] = [
  { name: 'Ink', hex: '#232755' },
  { name: 'Walnut', hex: '#58392f' },
  { name: 'Toffee', hex: '#9a6543' },
  { name: 'Wheat', hex: '#ecc982' },
  { name: 'Silver', hex: '#dcdcec' },
  { name: 'Cobalt', hex: '#4a62cf' },
  { name: 'Teal', hex: '#3f9a98' },
  { name: 'Lilac', hex: '#b9a0e6' },
  { name: 'Rose', hex: '#ee9dbb' },
  { name: 'Plum', hex: '#693d86' },
]

export const EYE_COLOURS: Swatch[] = [
  { name: 'Ink', hex: '#2b3068' },
  { name: 'Hazel', hex: '#8a6134' },
  { name: 'Moss', hex: '#4f8a55' },
  { name: 'Lagoon', hex: '#2f8d93' },
  { name: 'Cobalt', hex: '#4a62cf' },
  { name: 'Violet', hex: '#8a5fc4' },
]

/** One cloth palette for everything worn, so any two things go together. */
export const CLOTH: Swatch[] = [
  { name: 'Cobalt', hex: '#4a5fc6' },
  { name: 'Butter', hex: '#f7dc82' },
  { name: 'Teal', hex: '#5fb3ad' },
  { name: 'Lilac', hex: '#cdb9ee' },
  { name: 'Cream', hex: '#f8f0dd' },
  { name: 'Ink', hex: '#2a3068' },
  { name: 'Mint', hex: '#b4e3ca' },
  { name: 'Plum', hex: '#6b4187' },
  { name: 'Periwinkle', hex: '#97a4ea' },
  { name: 'Lagoon', hex: '#236570' },
  { name: 'Rose', hex: '#eea6c1' },
  { name: 'Pistachio', hex: '#cfe09d' },
]

export const FACES = ['Round', 'Soft square', 'Egg', 'Wide'] as const
export const HAIRSTYLES = ['Bald', 'Crop', 'Bob', 'Curls', 'Top bun', 'Space buns', 'Long', 'Swoop', 'Cloud', 'Braids', 'Crest'] as const
export const EXTRAS = ['Nothing', 'Round glasses', 'Freckles', 'Moustache', 'Star cheek', 'Monocle', 'Eyepatch'] as const
export const TOPS = ['Tee', 'Striped jumper', 'Checker knit', 'Roll neck', 'Spotted shirt', 'Dungarees', 'Hoodie'] as const
export const BOTTOMS = ['Trousers', 'Shorts', 'Skirt', 'Wide legs', 'Checkers'] as const
export const SHOES = ['Sneakers', 'Boots', 'Clogs', 'Slippers'] as const
export const OUTERWEAR = ['Nothing', 'Cape', 'Long coat', 'Varsity jacket', 'Poncho'] as const
export const HATS = ['Nothing', 'Witch hat', 'Beret', 'Crown', 'Beanie', 'Rook', 'Jester', 'Bucket hat', 'Mushroom'] as const
export const ACCESSORIES = ['Nothing', 'Scarf', 'Medal', 'Satchel', 'Headphones', 'Lucky die', 'Pocket pawn'] as const
export const EXPRESSIONS = ['Happy', 'Smirk', 'Delighted', 'Sleepy', 'Grumpy', 'Surprised'] as const
export const POSES = ['Easy', 'Hands on hips', 'Thinking', 'Proud', 'Cross-legged'] as const
export const IDLES = ['Breathe', 'Sway', 'Bounce', 'Look around'] as const
export const EMOTES = ['Wave', 'Cheer', 'Dance', 'Shrug', 'Bow'] as const

const names = (swatches: Swatch[]) => swatches.map((swatch) => swatch.name)

/**
 * The order here is the order of the saved code. Append, never reorder.
 * `colour` marks the lists that are swatches rather than shapes.
 */
export const FIELDS = {
  skin: names(SKINS),
  face: FACES,
  hair: HAIRSTYLES,
  hairColour: names(HAIR_COLOURS),
  eyeColour: names(EYE_COLOURS),
  extra: EXTRAS,
  top: TOPS,
  topColour: names(CLOTH),
  bottom: BOTTOMS,
  bottomColour: names(CLOTH),
  shoes: SHOES,
  shoeColour: names(CLOTH),
  outer: OUTERWEAR,
  outerColour: names(CLOTH),
  hat: HATS,
  hatColour: names(CLOTH),
  accessory: ACCESSORIES,
  accessoryColour: names(CLOTH),
  expression: EXPRESSIONS,
  pose: POSES,
  idle: IDLES,
  emote: EMOTES,
} as const satisfies Record<string, readonly string[]>

export type Field = keyof typeof FIELDS
export const FIELD_ORDER = Object.keys(FIELDS) as Field[]

/** A character: for each field, which entry in its list. */
export type Avatar = Record<Field, number>
