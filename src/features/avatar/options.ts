/**
 * Everything a COVEN character can be.
 *
 * One table drives the whole system: the studio's shelves, the code a
 * character is saved as, the randomiser and the 3D figure all read it. To add
 * a hat, add it to the end of `HATS`, then draw it in `figure/hats.ts`. Always
 * at the end: a saved character stores positions in these lists.
 */

export type Swatch = { name: string; hex: string }

export const SKINS: Swatch[] = [
  { name: 'Porcelain', hex: '#f0cdb0' },
  { name: 'Sand', hex: '#dfa97f' },
  { name: 'Honey', hex: '#c98557' },
  { name: 'Amber', hex: '#a5623a' },
  { name: 'Chestnut', hex: '#74412a' },
  { name: 'Cocoa', hex: '#4a281c' },
  { name: 'Ink', hex: '#1d1814' },
  { name: 'Ultramarine', hex: '#2331d6' },
]

export const HAIR_COLOURS: Swatch[] = [
  { name: 'Ink', hex: '#16130f' },
  { name: 'Walnut', hex: '#4b2b1c' },
  { name: 'Chestnut', hex: '#8a4526' },
  { name: 'Straw', hex: '#e0b25a' },
  { name: 'Silver', hex: '#d9d2c0' },
  { name: 'Ultramarine', hex: '#2331d6' },
  { name: 'Bottle', hex: '#1f5247' },
  { name: 'Lilac', hex: '#b39be0' },
  { name: 'Pink', hex: '#ec93ad' },
  { name: 'Vermilion', hex: '#e4452a' },
]

export const EYE_COLOURS: Swatch[] = [
  { name: 'Ink', hex: '#16130f' },
  { name: 'Hazel', hex: '#8a5a24' },
  { name: 'Moss', hex: '#4d7a3f' },
  { name: 'Sky', hex: '#4b8fb5' },
  { name: 'Ultramarine', hex: '#2331d6' },
  { name: 'Violet', hex: '#7a4fb8' },
]

/** One cloth palette for everything worn, so any two things go together. */
export const CLOTH: Swatch[] = [
  { name: 'Ultramarine', hex: '#2331d6' },
  { name: 'Gold', hex: '#eca62c' },
  { name: 'Sage', hex: '#a9bb8f' },
  { name: 'Lilac', hex: '#b39be0' },
  { name: 'Paper', hex: '#f4ead0' },
  { name: 'Ink', hex: '#16130f' },
  { name: 'Sky', hex: '#a3c8dc' },
  { name: 'Oxblood', hex: '#7c1f2b' },
  { name: 'Slate', hex: '#5a6478' },
  { name: 'Bottle', hex: '#1f5247' },
  { name: 'Pink', hex: '#ec93ad' },
  { name: 'Vermilion', hex: '#e4452a' },
]

export const FACES = ['Oval', 'Square', 'Long', 'Round'] as const
export const HAIRSTYLES = ['Bald', 'Crop', 'Bob', 'Curls', 'Top bun', 'Space buns', 'Long', 'Swoop', 'Halo', 'Braids', 'Mohawk'] as const
export const EXTRAS = ['Nothing', 'Round glasses', 'Freckles', 'Moustache', 'Beauty spot', 'Monocle', 'Eyepatch'] as const
export const TOPS = ['Tee', 'Striped jumper', 'Check knit', 'Roll neck', 'Spotted shirt', 'Dungarees', 'Hoodie'] as const
export const BOTTOMS = ['Trousers', 'Shorts', 'Skirt', 'Wide legs', 'Checks'] as const
export const SHOES = ['Plimsolls', 'Boots', 'Brogues', 'Slippers'] as const
export const OUTERWEAR = ['Nothing', 'Cape', 'Long coat', 'Varsity jacket', 'Poncho'] as const
export const HATS = ['Nothing', 'Witch hat', 'Beret', 'Crown', 'Beanie', 'Rook', 'Jester', 'Bucket hat', 'Mushroom'] as const
export const ACCESSORIES = ['Nothing', 'Scarf', 'Medal', 'Satchel', 'Headphones', 'Lucky die', 'Pocket pawn'] as const
export const EXPRESSIONS = ['Happy', 'Smirk', 'Delighted', 'Sleepy', 'Grumpy', 'Surprised'] as const
export const POSES = ['Easy', 'Hands on hips', 'Thinking', 'Arms folded', 'Leaning'] as const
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
