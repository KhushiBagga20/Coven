import { BoxGeometry, CatmullRomCurve3, Group, MathUtils, TubeGeometry, Vector3, type Object3D, type ShaderMaterial } from 'three'

import { INKS, luminance, mix } from '@/features/print/inks'
import { ink, partnerOf, type Pattern } from '@/features/print/shader'
import { paletteOf } from '../codec'
import { ACCESSORIES, BOTTOMS, EXPRESSIONS, EXTRAS, OUTERWEAR, SHOES, TOPS, type Avatar } from '../options'
import { STAND, type Joints } from '../rig'
import { ball, bead, dome, drum, faceLine, HEAD_SHAPES, headGeometry, Limb, onFace, ring, tube, turned, wire, type HeadShape } from './forms'
import { addHair } from './hair'
import { addHat } from './hats'
import { put } from './put'

/**
 * A COVEN figure.
 *
 * Six heads tall, drawn from a handful of turned shapes and four continuous
 * limbs, and inked with the print shader. It is plain three.js, with no React
 * in it, so the same figure can sit in a room, pose in the wardrobe, and be
 * photographed for a portrait without three versions of it existing.
 *
 * Feet at y = 0, facing +z, about 1.8 tall before hats.
 */
const UPPER = 0.27
const FORE = 0.245
const THIGH = 0.44
const SHIN = 0.43

const arm = tube([[0, 0.052], [0.12, 0.047], [UPPER, 0.038], [0.36, 0.038], [UPPER + FORE, 0.026]], UPPER, 0.055)
const sleeveLong = tube([[0, 0.066], [0.12, 0.06], [UPPER, 0.052], [0.4, 0.05], [UPPER + FORE - 0.035, 0.043]], UPPER, 0.055)
const sleeveShort = tube([[0, 0.066], [0.1, 0.066], [0.17, 0.07]], UPPER, 0.055)
const sleeveCoat = tube([[0, 0.076], [0.12, 0.072], [UPPER, 0.063], [0.4, 0.062], [UPPER + FORE - 0.02, 0.06]], UPPER, 0.055)
const leg = tube([[0, 0.084], [0.2, 0.07], [THIGH, 0.05], [0.58, 0.054], [THIGH + SHIN, 0.032]], THIGH, 0.08)
const trouser = tube([[0, 0.098], [0.2, 0.088], [THIGH, 0.073], [0.7, 0.066], [THIGH + SHIN - 0.02, 0.062]], THIGH, 0.08)
const trouserWide = tube([[0, 0.1], [0.2, 0.1], [THIGH, 0.1], [0.7, 0.115], [THIGH + SHIN, 0.13]], THIGH, 0.08)
const shorts = tube([[0, 0.1], [0.16, 0.1], [0.33, 0.104]], THIGH, 0.08)
const lapSkirt = tube([[0, 0.112], [0.25, 0.125], [THIGH + 0.06, 0.135], [THIGH + 0.2, 0.15]], THIGH, 0.08)
const sock = tube([[0, 0.001], [THIGH + SHIN - 0.17, 0.001], [THIGH + SHIN - 0.165, 0.05], [THIGH + SHIN, 0.042]], THIGH, 0.08)
const boot = tube([[0, 0.001], [THIGH + SHIN - 0.24, 0.001], [THIGH + SHIN - 0.235, 0.066], [THIGH + SHIN, 0.056]], THIGH, 0.08)

const torso = turned([[0, -0.07], [0.1, -0.065], [0.142, -0.01], [0.136, 0.06], [0.112, 0.16], [0.126, 0.28], [0.142, 0.37], [0.126, 0.445], [0.075, 0.49], [0, 0.5]])
const skirt = turned([[0.27, -0.56], [0.262, -0.55], [0.21, -0.3], [0.158, -0.05], [0.118, 0.14]])
const coat = turned([[0.255, -0.5], [0.24, -0.4], [0.178, -0.08], [0.138, 0.14], [0.152, 0.28], [0.166, 0.37], [0.148, 0.45], [0.085, 0.505]], 0.3)
const coatSat = turned([[0.178, -0.1], [0.172, -0.06], [0.138, 0.14], [0.152, 0.28], [0.166, 0.37], [0.148, 0.45], [0.085, 0.505]], 0.3)
const jacket = turned([[0.16, -0.01], [0.168, 0.03], [0.146, 0.14], [0.154, 0.28], [0.166, 0.37], [0.148, 0.45], [0.085, 0.505]], 0.34)
const cape = turned([[0.43, -0.6], [0.36, -0.3], [0.28, 0.08], [0.225, 0.32], [0.17, 0.45], [0.09, 0.515]], 0.95)
const capeSat = turned([[0.33, -0.16], [0.28, 0.08], [0.225, 0.32], [0.17, 0.45], [0.09, 0.515]], 0.95)
const poncho = turned([[0.39, 0.05], [0.385, 0.06], [0.31, 0.2], [0.21, 0.38], [0.1, 0.5]])
const bib = turned([[0.146, -0.01], [0.14, 0.06], [0.117, 0.16], [0.13, 0.28], [0.138, 0.32]])
export const pawn = turned([[0, 0], [0.34, 0], [0.36, 0.08], [0.3, 0.15], [0.2, 0.22], [0.12, 0.42], [0.13, 0.46], [0.2, 0.5], [0.12, 0.53], [0.19, 0.6], [0.21, 0.69], [0.16, 0.79], [0, 0.84]])
const box = new BoxGeometry(1, 1, 1)
/* Over one shoulder, across the chest, down to the hip, and back up behind. */
const strap = new TubeGeometry(
  new CatmullRomCurve3([[0.11, 0.475, 0.02], [0.07, 0.4, 0.118], [-0.03, 0.24, 0.128], [-0.14, 0.06, 0.1], [-0.185, 0.0, 0.03], [-0.13, 0.08, -0.09], [0.02, 0.3, -0.125], [0.1, 0.45, -0.07]].map((p) => new Vector3(...(p as [number, number, number]))), true),
  80, 0.0105, 8, true,
)

/** Contour width in pixels. Enough to part two black sleeves, not enough to look drawn round. */
const LINE = 1.7

export type Figure = {
  object: Group
  pose: (joints: Joints) => void
  /** 1 is open, 0 is shut. */
  blink: (open: number) => void
  dispose: () => void
}

export function buildFigure(avatar: Avatar, { seated = false, grain = 0, line = LINE }: { seated?: boolean; grain?: number; line?: number } = {}): Figure {
  const c = paletteOf(avatar)
  const paint = (colour: string, inside = false): ShaderMaterial => ink(colour, { contour: line, inside, grain })
  const woven = (colour: string, pattern: Pattern, repeat: [number, number]) => ink(colour, { contour: line, pattern, repeat, grain, inside: true })
  /* Skin in shade stays warm; it never goes grey. */
  const skin = ink(c.skin, { contour: line, grain, shade: mix(c.skin, '#2a0f08', luminance(c.skin) > 0.35 ? 0.42 : 0.5) })

  const object = new Group()
  const hips = new Group()
  hips.position.y = STAND
  const spine = new Group()
  spine.position.y = 0.04
  hips.add(spine)
  object.add(hips)
  const limbs: Limb[] = []

  /* ── below the waist ── */
  const bottom = BOTTOMS[avatar.bottom] ?? 'Trousers'
  const cloth = bottom === 'Checks' ? woven(c.bottom, 'check', [8, 18]) : paint(c.bottom)
  const bare = bottom === 'Shorts' || bottom === 'Skirt'
  const shoe = SHOES[avatar.shoes] ?? 'Plimsolls'
  const leather = paint(c.shoes)
  const sole = paint(shoe === 'Plimsolls' ? INKS.card : mix(c.shoes, INKS.ink, 0.6))
  put(hips, ball, bottom === 'Checks' ? woven(c.bottom, 'check', [12, 4]) : cloth, [0, 0.0, 0], [0, 0, 0], [0.155, 0.095, 0.115])
  if (bottom === 'Skirt' && !seated) put(hips, skirt, paint(c.bottom, true), [0, 0.03, 0], [0, 0, 0], [1, 1, 0.84])

  const legs = ([-1, 1] as const).map((side) => {
    const limb = new Limb(THIGH)
    limb.root.position.set(side * 0.078, -0.01, 0)
    if (bare) {
      limb.wear(leg, skin)
      limb.wear(sock, paint(INKS.card))
    }
    if (bottom === 'Trousers' || bottom === 'Checks') limb.wear(trouser, cloth)
    if (bottom === 'Wide legs') limb.wear(trouserWide, paint(c.bottom, true))
    if (bottom === 'Shorts') limb.wear(shorts, paint(c.bottom, true))
    if (bottom === 'Skirt' && seated) limb.wear(lapSkirt, paint(c.bottom, true))
    if (shoe === 'Boots') limb.wear(boot, leather)
    const foot = new Group()
    foot.position.y = -SHIN
    limb.lower.add(foot)
    put(foot, ball, leather, [0, 0.0, 0.045], [0.08, 0, 0], [0.052, 0.045, 0.115])
    put(foot, ball, sole, [0, -0.024, 0.045], [0, 0, 0], [0.055, 0.016, 0.119])
    if (shoe === 'Brogues') put(foot, box, sole, [0, -0.026, -0.04], [0, 0, 0], [0.07, 0.034, 0.05])
    if (shoe === 'Plimsolls') put(foot, bead, sole, [0, 0.016, 0.118], [0, 0, 0], [0.036, 0.018, 0.034])
    if (shoe === 'Slippers') put(foot, bead, paint(partnerOf(c.shoes)), [0, 0.04, 0.085], [0, 0, 0], 0.022)
    hips.add(limb.root)
    limbs.push(limb)
    return limb
  })

  /* ── above it ── */
  const top = TOPS[avatar.top] ?? 'Tee'
  const outer = OUTERWEAR[avatar.outer] ?? 'Nothing'
  const shirt = top === 'Dungarees' ? INKS.card : c.top
  const pattern: Pattern | null = top === 'Striped jumper' ? 'stripe' : top === 'Check knit' ? 'check' : top === 'Spotted shirt' ? 'spot' : null
  const body = pattern ? woven(shirt, pattern, pattern === 'stripe' ? [1, 9] : pattern === 'check' ? [14, 12] : [14, 12]) : paint(shirt)
  const sleeve = pattern ? woven(shirt, pattern, pattern === 'stripe' ? [1, 9] : pattern === 'check' ? [8, 12] : [7, 10]) : paint(shirt)
  const flatBody: [number, number, number] = [1.12, 1, 0.78]
  put(spine, torso, body, [0, 0, 0], [0, 0, 0], flatBody)
  for (const side of [-1, 1]) put(spine, ball, outer === 'Nothing' || outer === 'Cape' ? sleeve : paint(outer === 'Varsity jacket' ? partnerOf(c.outer) : c.outer), [side * 0.145, 0.408, 0], [0, 0, 0], [0.064, 0.06, 0.06])
  if (top === 'Roll neck') put(spine, ring, paint(shirt), [0, 0.51, 0.004], [Math.PI / 2, 0, 0], [0.058, 0.056, 0.2])
  if (top === 'Hoodie') {
    put(spine, ball, paint(shirt), [0, 0.45, -0.085], [0.5, 0, 0], [0.12, 0.07, 0.075])
    put(spine, ring, paint(shirt), [0, 0.485, 0.01], [Math.PI / 2 + 0.25, 0, 0], [0.078, 0.076, 0.14])
  }
  if (top === 'Spotted shirt') for (const side of [-1, 1]) put(spine, ball, paint(partnerOf(c.top)), [side * 0.036, 0.478, 0.055], [0.5, 0, side * 0.7], [0.042, 0.02, 0.012])
  if (top === 'Dungarees') {
    put(spine, bib, paint(c.top, true), [0, 0, 0], [0, 0, 0], [1.14, 1, 0.82])
    for (const side of [-1, 1]) {
      put(spine, ball, paint(c.top), [side * 0.078, 0.37, 0.092], [-0.2, 0, side * 0.06], [0.016, 0.075, 0.014])
      put(spine, bead, paint(INKS.gold), [side * 0.078, 0.308, 0.108], [0, 0, 0], [0.012, 0.012, 0.007])
    }
  }

  const over = paint(c.outer, true)
  const trim = paint(partnerOf(c.outer))
  if (outer === 'Cape') {
    put(spine, seated ? capeSat : cape, over)
    put(spine, ring, over, [0, 0.49, 0], [Math.PI / 2 - 0.1, 0, 0], [0.08, 0.076, 0.14])
    put(spine, bead, paint(INKS.gold), [0, 0.472, 0.085], [0, 0, 0], [0.018, 0.018, 0.01])
  }
  if (outer === 'Long coat') {
    put(spine, seated ? coatSat : coat, over, [0, 0, 0], [0, 0, 0], [1.1, 1, 0.84])
    for (const side of [-1, 1]) put(spine, ball, trim, [side * 0.052, 0.395, 0.112], [-0.25, side * 0.4, side * 0.3], [0.02, 0.075, 0.008])
  }
  if (outer === 'Varsity jacket') {
    put(spine, jacket, over, [0, 0, 0], [0, 0, 0], [1.12, 1, 0.86])
    put(spine, ring, trim, [0, 0.492, 0], [Math.PI / 2 + 0.15, 0, 0], [0.076, 0.07, 0.1])
  }
  if (outer === 'Poncho') put(spine, poncho, woven(c.outer, 'stripe', [1, 5]))

  const arms = ([-1, 1] as const).map((side) => {
    const limb = new Limb(UPPER)
    limb.root.position.set(side * 0.158, 0.408, 0)
    limb.wear(arm, skin)
    if (outer === 'Long coat') limb.wear(sleeveCoat, paint(c.outer, true))
    else if (outer === 'Varsity jacket') limb.wear(sleeveCoat, paint(partnerOf(c.outer), true))
    else if (top === 'Tee' || top === 'Spotted shirt') limb.wear(sleeveShort, pattern ? woven(shirt, pattern, [7, 4]) : paint(shirt, true))
    else limb.wear(sleeveLong, sleeve)
    const hand = new Group()
    hand.position.y = -FORE
    limb.lower.add(hand)
    put(hand, ball, skin, [0, -0.035, 0.004], [0, 0, 0], [0.028, 0.048, 0.02])
    put(hand, ball, skin, [0, -0.075, 0.01], [0.25, 0, 0], [0.023, 0.036, 0.014])
    put(hand, ball, skin, [-side * 0.026, -0.032, 0.014], [0, 0, -side * 0.5], [0.0095, 0.032, 0.0105])
    spine.add(limb.root)
    limbs.push(limb)
    return limb
  })
  put(spine, drum, skin, [0, 0.515, 0.0], [0.08, 0, 0], [0.046, 0.12, 0.046])

  addAccessory(spine, ACCESSORIES[avatar.accessory] ?? 'Nothing', c.accessory, paint)

  /* ── the head ── */
  const neck = new Group()
  neck.position.set(0, 0.555, 0.006)
  spine.add(neck)
  const head = new Group()
  head.position.set(0, 0.17, 0.012)
  head.scale.set(0.45, 0.53, 0.5)
  neck.add(head)
  const { eyes } = addFace(head, avatar, c, skin, paint)
  addHair(head, avatar.hair, paint(c.hair, true), avatar.hat !== 0)
  addHat(head, avatar.hat, c.hat, partnerOf(c.hat), avatar.hair === 8 || avatar.hair === 3, paint)
  if (ACCESSORIES[avatar.accessory] === 'Headphones') {
    put(head, wire, paint(INKS.ink), [0, 0.02, -0.02], [0, 0, 0], [0.37, 0.41, 0.5])
    for (const side of [-1, 1]) put(head, drum, paint(c.accessory), [side * 0.355, -0.02, -0.02], [0, 0, Math.PI / 2], [0.11, 0.08, 0.11])
  }

  return {
    object,
    pose(j) {
      hips.position.y = j.hipY
      hips.rotation.set(0, j.twist, j.lean)
      spine.rotation.set(j.bow, 0, -j.lean * 0.5)
      neck.rotation.set(j.headX, j.headY, j.headZ)
      arms[0]!.upper.rotation.set(-j.fwdL, 0, -j.outL)
      arms[1]!.upper.rotation.set(-j.fwdR, 0, j.outR)
      arms[0]!.lower.rotation.set(-j.bendL, 0, j.inL)
      arms[1]!.lower.rotation.set(-j.bendR, 0, -j.inR)
      legs[0]!.upper.rotation.set(-j.thighL, 0, -j.splayL)
      legs[1]!.upper.rotation.set(-j.thighR, 0, j.splayR)
      legs[0]!.lower.rotation.set(j.kneeL, 0, j.splayL)
      legs[1]!.lower.rotation.set(j.kneeR, 0, -j.splayR)
    },
    blink(open) {
      for (const eye of eyes) eye.scale.y = MathUtils.lerp(0.06, 1, open)
    },
    dispose() {
      for (const limb of limbs) limb.dispose()
    },
  }
}

/* ── the face ─────────────────────────────────────────────────────────────── */

const YAW = 0.37
const LEVEL = 0.03

const BROW: Record<string, { pitch: number; tilt: number; bend: number }> = {
  Happy: { pitch: 0.28, tilt: 0.02, bend: -0.07 },
  Smirk: { pitch: 0.28, tilt: 0.05, bend: -0.05 },
  Delighted: { pitch: 0.33, tilt: 0, bend: -0.1 },
  Sleepy: { pitch: 0.26, tilt: -0.04, bend: -0.05 },
  Grumpy: { pitch: 0.21, tilt: 0.09, bend: -0.01 },
  Surprised: { pitch: 0.38, tilt: 0, bend: -0.11 },
}

type Palette = ReturnType<typeof paletteOf>

function addFace(head: Group, avatar: Avatar, c: Palette, skin: ShaderMaterial, paint: (colour: string, inside?: boolean) => ShaderMaterial) {
  const shape: HeadShape = HEAD_SHAPES[avatar.face] ?? HEAD_SHAPES[0]!
  const mood = EXPRESSIONS[avatar.expression] ?? 'Happy'
  const extra = EXTRAS[avatar.extra] ?? 'Nothing'
  const dark = luminance(c.skin) < 0.22
  /* On very dark skin the drawing is done in a lighter line, as a printer would. */
  const drawn = ink(dark ? mix(c.skin, INKS.paper, 0.62) : mix(c.skin, INKS.ink, 0.86), { contour: 0 })
  const lash = ink(dark ? '#000000' : INKS.ink)
  const lips = ink(mix(c.skin, dark ? '#c9574a' : '#a3262c', dark ? 0.55 : 0.5))
  const eyes: Group[] = []

  put(head, headGeometry(shape), skin)
  for (const side of [-1, 1] as const) {
    put(head, ball, skin, [side * 0.315 * shape.wide, -0.035, -0.03], [0, side * 0.3, 0], [0.028, 0.07, 0.045])
    const brow = BROW[mood] ?? BROW.Happy!
    const hair = avatar.hair === 0 ? INKS.ink : c.hair
    put(head, faceLine(shape, { pitch: brow.pitch, yaw: YAW * side, half: 0.17, bend: brow.bend, tilt: brow.tilt * side, thick: 0.0125 }), luminance(hair) < 0.2 && dark ? drawn : ink(mix(hair, INKS.ink, 0.25)))
    if (extra === 'Eyepatch' && side === -1) continue

    if (mood === 'Delighted' || mood === 'Sleepy') {
      put(head, faceLine(shape, { pitch: LEVEL, yaw: YAW * side, half: 0.135, bend: mood === 'Delighted' ? -0.12 : 0.08, thick: 0.0125 }), lash)
      continue
    }
    const eye = new Group()
    eye.position.set(...onFace(shape, YAW * side, LEVEL, -0.004))
    eye.rotation.set(-LEVEL, YAW * side * 0.9, 0)
    head.add(eye)
    eyes.push(eye)
    const wide = mood === 'Surprised' ? 1.35 : mood === 'Grumpy' ? 0.82 : 1
    put(eye, ball, ink(INKS.card, { shade: INKS.card }), [0, 0, 0], [0, 0, 0], [0.05, 0.029 * wide, 0.012])
    put(eye, bead, ink(c.eye, { shade: c.eye }), [-side * 0.002, 0.001, 0.0085], [0, 0, 0], [0.023, 0.026 * Math.min(1.15, wide), 0.008])
    put(eye, bead, ink(INKS.ink, { shade: INKS.ink }), [-side * 0.002, 0.001, 0.0145], [0, 0, 0], [0.0115, 0.0135, 0.005])
    put(head, faceLine(shape, { pitch: LEVEL + 0.052 * wide, yaw: YAW * side, half: 0.158, bend: -0.085 * wide, thick: 0.0125, lift: 0.008 }), lash)
  }

  /* A real nose. In shade it draws itself. */
  const [, ny, nz] = onFace(shape, 0, 0.02)
  const soft = ink(c.skin, { shade: mix(c.skin, '#2a0f08', luminance(c.skin) > 0.35 ? 0.42 : 0.5) })
  put(head, ball, soft, [0, ny - 0.03, nz + 0.0], [-0.3, 0, 0], [0.024, 0.1, 0.034])
  put(head, ball, soft, [0, ny - 0.088, nz + 0.014], [0.2, 0, 0], [0.034, 0.026, 0.032])

  const at = -0.43
  if (mood === 'Delighted') {
    const [mx, my, mz] = onFace(shape, 0, -0.4, -0.006)
    put(head, dome, ink('#3a0f12'), [mx, my, mz], [Math.PI, 0, 0], [0.075, 0.058, 0.022])
    put(head, ball, ink(INKS.card), [mx, my - 0.006, mz + 0.012], [0, 0, 0], [0.062, 0.0105, 0.012])
  } else if (mood === 'Surprised') {
    put(head, ball, ink('#3a0f12'), onFace(shape, 0, at, -0.004), [0.4, 0, 0], [0.026, 0.034, 0.014])
  } else {
    const curve = { Happy: 0.09, Smirk: 0.05, Sleepy: 0.02, Grumpy: -0.07 }[mood] ?? 0.09
    const [, uy, uz] = onFace(shape, 0, at + 0.036, -0.004)
    const [, ly, lz] = onFace(shape, 0, at - 0.045, -0.004)
    put(head, ball, lips, [0, uy, uz], [0.35, 0, 0], [0.047, 0.0145, 0.013])
    put(head, ball, lips, [0, ly, lz], [0.5, 0, 0], [0.041, 0.018, 0.015])
    put(head, faceLine(shape, { pitch: at, half: 0.2, bend: curve, tilt: mood === 'Smirk' ? 0.045 : 0, thick: 0.0075, lift: 0.007 }), lash)
  }

  const frame = paint(INKS.ink)
  if (extra === 'Round glasses' || extra === 'Monocle') {
    for (const side of extra === 'Monocle' ? [1] : [-1, 1]) {
      const [gx, gy, gz] = onFace(shape, YAW * side, LEVEL, 0.02)
      put(head, wire, extra === 'Monocle' ? paint(INKS.gold) : frame, [gx, gy, gz + 0.01], [0, YAW * side * 0.55, 0], [0.092, 0.084, 0.1])
    }
    if (extra === 'Round glasses') put(head, bead, frame, [0, 0.02, SKULL_FRONT], [0, 0, 0], [0.026, 0.008, 0.008])
  }
  if (extra === 'Freckles') for (const [yaw, pitch] of [[0.42, -0.14], [0.54, -0.18], [0.36, -0.2], [0.62, -0.1]] as const) for (const side of [-1, 1]) put(head, bead, drawn, onFace(shape, yaw * side, pitch, 0), [0, yaw * side, 0], [0.0075, 0.0075, 0.003])
  if (extra === 'Beauty spot') put(head, bead, lash, onFace(shape, 0.36, -0.34, 0), [0, 0.36, 0], [0.011, 0.011, 0.005])
  if (extra === 'Moustache') for (const side of [-1, 1]) put(head, ball, paint(avatar.hair === 0 ? INKS.ink : c.hair), onFace(shape, 0.12 * side, -0.31, 0.01), [0, 0.12 * side, -0.28 * side], [0.06, 0.021, 0.02])
  if (extra === 'Eyepatch') {
    put(head, ball, frame, onFace(shape, -YAW, LEVEL - 0.01, 0.006), [0, -YAW, 0], [0.08, 0.075, 0.022])
    put(head, wire, frame, [0, 0.07, 0], [Math.PI / 2 - 0.12, 0.3, 0], [0.327, 0.327, 0.16])
  }
  return { eyes }
}
const SKULL_FRONT = 0.348

function addAccessory(spine: Object3D, kind: string, colour: string, paint: (colour: string, inside?: boolean) => ShaderMaterial) {
  const main = paint(colour)
  switch (kind) {
    case 'Scarf':
      put(spine, ring, main, [0, 0.492, 0.004], [Math.PI / 2, 0, 0], [0.086, 0.082, 0.22])
      put(spine, ball, main, [0.055, 0.34, 0.125], [-0.06, 0, 0.1], [0.032, 0.15, 0.014])
      put(spine, ball, paint(partnerOf(colour)), [0.066, 0.215, 0.134], [-0.06, 0, 0.1], [0.029, 0.014, 0.013])
      break
    case 'Medal':
      for (const side of [-1, 1]) put(spine, ball, main, [side * 0.035, 0.38, 0.105], [-0.2, 0, -side * 0.36], [0.011, 0.095, 0.006])
      put(spine, ball, paint(INKS.gold), [0, 0.278, 0.122], [0, 0, 0], [0.036, 0.036, 0.011])
      break
    case 'Satchel':
      put(spine, strap, main)
      put(spine, box, main, [-0.2, -0.06, 0.04], [0, -0.15, -0.05], [0.06, 0.15, 0.19])
      put(spine, box, paint(partnerOf(colour)), [-0.232, -0.03, 0.045], [0, -0.15, -0.05], [0.012, 0.05, 0.05])
      break
    case 'Lucky die': {
      for (const side of [-1, 1]) put(spine, ball, paint(INKS.ink), [side * 0.034, 0.4, 0.1], [-0.2, 0, -side * 0.32], [0.004, 0.1, 0.004])
      const die = new Group()
      die.position.set(0, 0.275, 0.142)
      die.rotation.set(0.5, 0.65, 0.2)
      spine.add(die)
      put(die, box, main, [0, 0, 0], [0, 0, 0], 0.062)
      for (const [x, y, z] of [[0, 0, 0.5], [0.5, 0.24, 0.24], [0.5, -0.24, -0.24], [0.25, 0.5, 0.25], [-0.25, 0.5, -0.25]] as const) put(die, bead, paint(partnerOf(colour)), [x * 0.062, y * 0.062, z * 0.062], [0, 0, 0], 0.0065)
      break
    }
    case 'Pocket pawn':
      put(spine, pawn, main, [-0.155, 0.462, 0.01], [0, 0, 0.05], 0.17)
      break
  }
}
