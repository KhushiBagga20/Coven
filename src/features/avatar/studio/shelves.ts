import { CLOTH, EYE_COLOURS, HAIR_COLOURS, SKINS, type Field, type Swatch } from '../options'
import type { Shot } from '../booth'

/**
 * How the wardrobe is laid out: which lists live on which shelf.
 *
 * A `looks` list is shown as pictures of *you* wearing each thing; a `colours`
 * list is paint pots. New options need nothing here. A new list needs a line.
 */
export type Rail =
  | { kind: 'looks'; field: Field; title: string; shot: Shot }
  | { kind: 'colours'; field: Field; title: string; pots: Swatch[]; /** Hidden while this other field is "Nothing". */ needs?: Field }
  | { kind: 'words'; field: Field; title: string }

export type Shelf = { id: string; label: string; rails: Rail[] }

export const SHELVES: Shelf[] = [
  {
    id: 'face',
    label: 'Face',
    rails: [
      { kind: 'colours', field: 'skin', title: 'Skin', pots: SKINS },
      { kind: 'looks', field: 'face', title: 'Shape', shot: 'face' },
      { kind: 'looks', field: 'expression', title: 'Expression', shot: 'face' },
      { kind: 'colours', field: 'eyeColour', title: 'Eyes', pots: EYE_COLOURS },
      { kind: 'looks', field: 'extra', title: 'Finishing touch', shot: 'face' },
    ],
  },
  {
    id: 'hair',
    label: 'Hair',
    rails: [
      { kind: 'colours', field: 'hairColour', title: 'Colour', pots: HAIR_COLOURS },
      { kind: 'looks', field: 'hair', title: 'Style', shot: 'face' },
    ],
  },
  {
    id: 'hats',
    label: 'Hats',
    rails: [
      { kind: 'colours', field: 'hatColour', title: 'Colour', pots: CLOTH, needs: 'hat' },
      { kind: 'looks', field: 'hat', title: 'Hat', shot: 'face' },
    ],
  },
  {
    id: 'tops',
    label: 'Tops',
    rails: [
      { kind: 'colours', field: 'topColour', title: 'Colour', pots: CLOTH },
      { kind: 'looks', field: 'top', title: 'Top', shot: 'body' },
    ],
  },
  {
    id: 'coats',
    label: 'Coats',
    rails: [
      { kind: 'colours', field: 'outerColour', title: 'Colour', pots: CLOTH, needs: 'outer' },
      { kind: 'looks', field: 'outer', title: 'Over the top', shot: 'body' },
    ],
  },
  {
    id: 'bottoms',
    label: 'Bottoms',
    rails: [
      { kind: 'colours', field: 'bottomColour', title: 'Colour', pots: CLOTH },
      { kind: 'looks', field: 'bottom', title: 'Bottoms', shot: 'body' },
      { kind: 'colours', field: 'shoeColour', title: 'Shoe colour', pots: CLOTH },
      { kind: 'looks', field: 'shoes', title: 'Shoes', shot: 'body' },
    ],
  },
  {
    id: 'extras',
    label: 'Extras',
    rails: [
      { kind: 'colours', field: 'accessoryColour', title: 'Colour', pots: CLOTH, needs: 'accessory' },
      { kind: 'looks', field: 'accessory', title: 'Something to carry', shot: 'body' },
    ],
  },
  {
    id: 'moves',
    label: 'Moves',
    rails: [
      { kind: 'looks', field: 'pose', title: 'How you stand', shot: 'body' },
      { kind: 'words', field: 'idle', title: 'When nothing’s happening' },
      { kind: 'words', field: 'emote', title: 'How you say hello' },
    ],
  },
]
