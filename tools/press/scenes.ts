import { BoxGeometry, Group, PerspectiveCamera, PlaneGeometry, Vector3, type Camera, type Object3D } from 'three'

import { decodeAvatar, encodeAvatar } from '../../src/features/avatar/codec'
import { buildFigure } from '../../src/features/avatar/figure/figure'
import { ball, drum, turned } from '../../src/features/avatar/figure/forms'
import { put, type Triple } from '../../src/features/avatar/figure/put'
import { FIELD_ORDER, type Avatar } from '../../src/features/avatar/options'
import { jointsAt, SEAT, STAND, type Joints } from '../../src/features/avatar/rig'
import { INKS, mix } from '../../src/features/print/inks'
import { flat, ink } from '../../src/features/print/shader'
import { at, book, bottle, C, card, die, domino, G, glove, house, lamp, mug, pen, pencil, piece, pin, printed, record, television, tile, tubeLine } from './things'

/** A picture: what is in it, where from, and on what. Built fresh each time. */
export type Picture = { name: string; width: number; height: number; ground: string | null; shadow?: string | null; make: () => { floor?: Object3D[]; objects: Object3D[]; camera: Camera } }

const look = (from: Triple, to: Triple, fov: number, aspect: number) => {
  const c = new PerspectiveCamera(fov, aspect, 0.1, 200)
  c.position.set(...from)
  c.lookAt(new Vector3(...to))
  return c
}
/** The house view: down and across, long lens. */
const iso = (span: number, aspect: number, aim: Triple = [0, 0.4, 0], turn = 0.62, tip = 0.66) => {
  const d = span / 2 / Math.tan((14 * Math.PI) / 360)
  return look([aim[0] + Math.sin(turn) * Math.cos(tip) * d, aim[1] + Math.sin(tip) * d, aim[2] + Math.cos(turn) * Math.cos(tip) * d], aim, 14, aspect)
}
const plane = new PlaneGeometry(60, 60)
const lay = (material: ReturnType<typeof ink>, y = 0, w = 1, d = 1, x = 0, z = 0, turn = 0) => put(new Group(), plane, material, [x, y, z], [-Math.PI / 2, 0, turn], [w, d, 1])
const board = (a: string, b: string, square = 1) => lay(ink(a, { shade: a, second: b, pattern: 'check', repeat: [60 / square, 60 / square], edge: -2 }))
const box = new BoxGeometry(1, 1, 1)
const disc = (r: number, colour: string, y = 0.001, x = 0, z = 0) => put(new Group(), drum, flat(colour, true), [x, y, z], [0, 0, 0], [r, 0.002, r])

const BASE: Avatar = Object.fromEntries(FIELD_ORDER.map((f) => [f, 0])) as Avatar
const who = (look: Partial<Avatar>): Avatar => ({ ...BASE, ...look })
void decodeAvatar
void encodeAvatar
function person(look: Partial<Avatar>, pose: Partial<Joints> = {}, seated = false): Group {
  const avatar = who(look)
  const f = buildFigure(avatar, { seated, grain: G, line: 2.6 })
  f.pose({ ...jointsAt({ pose: avatar.pose, idle: 0, time: 0, seated }), ...pose })
  return f.object
}
const stool = (colour: string) => {
  const g = new Group()
  put(g, drum, C(colour), [0, SEAT - 0.025, 0], [0, 0, 0], [0.21, 0.05, 0.21])
  put(g, drum, C(colour), [0, SEAT / 2, 0], [0, 0, 0], [0.035, SEAT, 0.035])
  put(g, drum, C(colour), [0, 0.015, 0], [0, 0, 0], [0.17, 0.03, 0.17])
  return g
}
function table(radius: number, top: string, edge: string): Group {
  const g = new Group()
  put(g, turned([[0.5, 0], [0.52, 0.03], [0.2, 0.08], [0.09, 0.2], [0.09, 0.7], [0, 0.71]]), C(edge))
  put(g, drum, C(edge, { edge: -2 }), [0, 0.725, 0], [0, 0, 0], [radius, 0.06, radius])
  put(g, drum, flat(top, true), [0, 0.758, 0], [0, 0, 0], [radius, 0.008, radius])
  return g
}
function round(people: Partial<Avatar>[], angles: number[], radius: number, seat: string, poses: Partial<Joints>[] = []) {
  return angles.flatMap((a, i) => {
    const p: Triple = [Math.sin(a) * (radius + 0.36), 0, -Math.cos(a) * (radius + 0.36)]
    return [at(stool(seat), p), at(person(people[i % people.length]!, poses[i], true), p, [0, -a, 0])]
  })
}
/** Something tall, lying on its side, centred where it spins. */
function laid(thing: Group, half: number, rise: number, turn: number): Group {
  const g = new Group()
  thing.rotation.x = Math.PI / 2
  thing.position.set(0, rise, -half)
  g.add(thing)
  g.rotation.y = turn
  return g
}
/** Skin and hair by name, so the cast list reads. */
const INKY = 6
const BLUE = 7

const P = [780, 1040] as const
const games: Picture[] = [
  {
    name: 'game-mafia', width: P[0], height: P[1], ground: INKS.red, shadow: INKS.ink,
    make: () => {
      const black: Partial<Avatar> = { skin: INKY, hairColour: 0, topColour: 5, bottomColour: 5, shoeColour: 5, outerColour: 5, hatColour: 5, expression: 3 }
      const cast = [{ ...black, hat: 2, outer: 2, top: 4 }, { ...black, hair: 2, outer: 2, top: 3, topColour: 4 }, { ...black, hair: 1, outer: 2, top: 3, topColour: 11, extra: 3 }, { ...black, hat: 7, outer: 1, top: 3 }, { ...black, hair: 4, outer: 2, top: 4 }]
      return {
        objects: [table(1.25, INKS.paper, '#9d9273'), ...round(cast, [0, -1.0, 1.0, -2.0, 2.0], 1.25, INKS.ink, [{ headX: 0.05 }, { headY: 0.5 }, { headY: -0.4 }, {}, {}]), at(card('spade', 'A'), [-0.2, 0.765, 0.1], [0, 0.4, 0], 0.5), at(card('spade', 'A'), [0.25, 0.765, -0.2], [0, -0.3, 0], 0.5), at(bottle(INKS.ink, INKS.red), [0.1, 0.765, 0.45], [0, 0, 0], 0.3)],
        camera: look([0, 7.4, 8.6], [0, 0.5, 0.25], 24, 0.75),
      }
    },
  },
  {
    name: 'game-geo', width: P[0], height: P[1], ground: INKS.sage, shadow: '#22301d',
    make: () => {
      const road = flat(INKS.paper, true)
      const floor = [lay(road, 0.001, 0.012, 1, -1.1, 0, 0.0), lay(road, 0.001, 1, 0.012, 0, 0.9), lay(road, 0.001, 1, 0.009, 0, -1.9, 0.18), lay(road, 0.001, 0.009, 1, 1.9, 0, 0.1), lay(flat(INKS.sky, true), 0.0015, 1, 0.016, 0, -3.6, -0.12)]
      const homes: [number, number, string, string, number][] = [[-2.1, 0.1, INKS.card, INKS.red, 0.1], [-2.2, -1.2, INKS.card, INKS.ink, 0], [0.9, -1.1, INKS.card, INKS.blue, 0], [2.8, 0, INKS.card, INKS.red, 0.1], [-0.1, 2.1, INKS.card, INKS.ink, 0], [1.2, 2, INKS.card, INKS.red, 0], [-2.1, 2.2, INKS.card, INKS.blue, 0], [0.4, -2.8, INKS.card, INKS.red, 0.2], [-2, -2.9, INKS.card, INKS.ink, 0.1]]
      return { floor, objects: [at(pin(INKS.blue), [0.35, 0, 0.15], [0, 0.6, 0], 1.12), ...homes.map(([x, z, w, r, t]) => at(house(w, r, 0.8), [x, 0, z], [0, t, 0], 0.72))], camera: iso(6.4, 0.75, [0, 0.8, 0]) }
    },
  },
  {
    name: 'game-draw', width: P[0], height: P[1], ground: INKS.gold, shadow: INKS.ink,
    make: () => ({
      floor: [lay(flat(INKS.card, true), 0.001, 0.07, 0.092, -0.2, 0.1, 0.2)],
      objects: [tubeLine([[-1.9, 0.03, 1.5], [-1.3, 0.03, 0.6], [-0.5, 0.03, 1.3], [0.2, 0.03, 0.9], [0.1, 0.03, -0.2], [-0.9, 0.03, -0.3], [-0.8, 0.03, 0.4], [0.4, 0.03, 0.3], [1.05, 0.03, -0.35]], 0.055, INKS.blue, { contour: 0 }), at(pencil(INKS.red, 2.5), [1.05, 0.02, -0.36], [-0.3, 0.2, -0.42])],
      camera: iso(7.4, 0.75, [0.35, 0.75, 0]),
    }),
  },
  {
    name: 'game-trivia', width: P[0], height: P[1], ground: INKS.blue, shadow: '#0a0f5c',
    make: () => ({
      objects: [tubeLine([[-0.75, 2.55, 0], [-0.72, 3.0, 0], [-0.2, 3.42, 0], [0.5, 3.3, 0], [0.78, 2.75, 0], [0.5, 2.2, 0], [0.06, 1.85, 0], [0, 1.2, 0]], 0.3, INKS.paper), put(new Group(), ball, C(INKS.paper), [-0.75, 2.55, 0], [0, 0, 0], 0.3), put(new Group(), ball, C(INKS.paper), [0, 1.2, 0], [0, 0, 0], 0.3), put(new Group(), ball, C(INKS.red), [0, 0.37, 0], [0, 0, 0], 0.37), at(die(INKS.card, INKS.ink, [4, 2, 6], 0.7), [-1.25, 0, 1.0], [0, 0.5, 0]), at(piece('pawn', INKS.ink), [1.35, 0, 0.7], [0, 0, 0], 0.9), at(piece('pawn', INKS.paper), [1.7, 0, -0.5], [0, 0, 0], 0.9)],
      camera: iso(6.3, 0.75, [0.1, 1.5, 0], 0.5, 0.48),
    }),
  },
  {
    name: 'game-songquiz', width: P[0], height: P[1], ground: INKS.pink, shadow: INKS.ink,
    make: () => {
      const deck = new Group()
      put(deck, new BoxGeometry(3.1, 0.42, 2.5), C(INKS.card), [0, 0.3, 0])
      put(deck, box, C(INKS.ink), [0, 0.06, 0], [0, 0, 0], [2.9, 0.12, 2.3])
      put(deck, drum, C('#5d564a'), [-0.32, 0.53, 0], [0, 0, 0], [1.08, 0.05, 1.08])
      deck.add(at(record(INKS.red, 1.02), [-0.32, 0.56, 0]))
      put(deck, drum, C(INKS.ink), [1.15, 0.6, -0.8], [0, 0, 0], [0.19, 0.18, 0.19])
      deck.add(tubeLine([[1.15, 0.74, -0.8], [1.12, 0.74, -0.1], [0.95, 0.72, 0.4], [0.5, 0.7, 0.62]], 0.035, INKS.ink))
      put(deck, box, C(INKS.ink), [0.45, 0.67, 0.64], [0, 0.35, 0], [0.22, 0.08, 0.12])
      for (const z of [0.5, 0.85]) put(deck, drum, C(INKS.blue), [1.2, 0.54, z], [0, 0, 0], [0.11, 0.08, 0.11])
      const sleeve = new Group()
      put(sleeve, box, C(INKS.blue), [0, 0.03, 0], [0, 0, 0], [2, 0.05, 2])
      const art = printed(2, 2, (c, w, h) => {
        c.fillStyle = INKS.card
        c.font = `${w * 0.52}px Gloock`
        c.textAlign = 'center'
        c.fillText('?', w / 2, h * 0.68)
      })
      art.rotation.x = -Math.PI / 2
      art.position.y = 0.058
      sleeve.add(art)
      return { objects: [at(deck, [0.2, 0, -0.75], [0, 0.1, 0]), at(sleeve, [-0.75, 0, 1.85], [0, 0.35, 0], 0.92), at(record(INKS.gold, 0.86), [0.35, 0, 1.75]), at(mug(INKS.card), [1.85, 0, 1.35], [0, -0.6, 0], 0.95)], camera: iso(6.5, 0.75, [0.15, 0.3, 0.35], 0.55, 0.72) }
    },
  },
  {
    name: 'game-truthdare', width: P[0], height: P[1], ground: INKS.bottle, shadow: '#07211b',
    make: () => ({
      floor: [disc(2.35, INKS.paper), disc(2.2, INKS.red, 0.003), disc(2.12, INKS.paper, 0.005)],
      objects: [laid(bottle('#2f7a68', INKS.gold), 0.94, 0.3, 0.75), ...Array.from({ length: 7 }, (_, i) => at(card(['heart', 'spade', 'diamond', 'club'][i % 4]!, ['T', 'D'][i % 2]!, INKS.card, i % 2 ? INKS.ink : INKS.red), [Math.sin((i / 7) * 6.283) * 1.62, 0.006, Math.cos((i / 7) * 6.283) * 1.62], [0, (i / 7) * 6.283, 0], 0.72))],
      camera: iso(6.2, 0.75, [0, 0, 0], 0.3, 1.0),
    }),
  },
  {
    name: 'game-knowme', width: P[0], height: P[1], ground: INKS.lilac, shadow: null,
    make: () => ({
      objects: [at(person({ skin: BLUE, hair: 4, hairColour: 0, top: 3, topColour: 5, expression: 0, accessory: 0 }, { headX: 0.02 }), [-0.36, 0, 0], [0, 1.35, 0]), at(person({ skin: 5, hair: 8, hairColour: 0, top: 1, topColour: 11, expression: 1, hat: 0 }, { headX: 0.02 }), [0.36, 0, 0], [0, -1.35, 0])],
      camera: look([0, 1.6, 7], [0, 1.47, 0], 11.8, 0.75),
    }),
  },
  {
    name: 'game-penfight', width: P[0], height: P[1], ground: INKS.sky, shadow: INKS.ink,
    make: () => {
      const rule = flat('#9fb4c4', true)
      const desk = new Group()
      put(desk, box, C(INKS.gold), [0, -0.2, 0], [0, 0, 0], [5.2, 0.4, 3.4])
      put(desk, box, C(INKS.card), [0, 0.02, 0.05], [0, 0.12, 0], [2.6, 0.03, 2.7])
      for (let i = 0; i < 9; i += 1) put(desk, box, rule, [0, 0.037, -1.05 + i * 0.27], [0, 0.12, 0], [2.4, 0.004, 0.014])
      const lie = (p: Group, x: number, z: number, turn: number, y = 0.2) => {
        const g = new Group()
        p.rotation.x = Math.PI / 2
        p.position.z = -1.3
        g.add(p)
        g.position.set(x, y, z)
        g.rotation.y = turn
        return g
      }
      return { objects: [desk, lie(pen(INKS.blue, INKS.ink), -0.35, 0.25, 0.9), lie(pen(INKS.red, INKS.card), 0.5, 0.0, -0.55, 0.42), at(mug(INKS.card), [-1.95, 0, -0.95], [0, 0.4, 0]), at(die(INKS.ink, INKS.card, [2, 5, 1], 0.4), [1.95, 0, 1.0], [0, 0.4, 0])], camera: iso(6.2, 0.75, [0, 0, 0], 0.5, 0.8) }
    },
  },
  {
    name: 'game-wordle', width: P[0], height: P[1], ground: INKS.paper, shadow: INKS.ink,
    make: () => {
      const rows = ['CROWN', 'TABLE', 'PAWNS', 'COVEN']
      const colours = ['ibpii', 'pbigi', 'bpgib', 'ggggg']
      const paint: Record<string, [string, string]> = { i: [INKS.ink, INKS.paper], b: [INKS.card, INKS.ink], p: [INKS.gold, INKS.ink], g: [INKS.blue, INKS.card] }
      return { objects: rows.flatMap((row, r) => [...row].map((letter, c) => at(tile(letter, ...paint[colours[r]![c]!]!, 0.74), [(c - 2) * 0.84, 0, (r - 1.5) * 0.88], [0, ((r * 7 + c * 3) % 5) * 0.03 - 0.06, 0]))), camera: iso(7.3, 0.75, [0, 0, 0], 0.42, 0.92) }
    },
  },
  {
    name: 'game-fightkaro', width: P[0], height: P[1], ground: INKS.gold, shadow: INKS.ink,
    make: () => {
      const boxer = (look: Partial<Avatar>, mitts: string, jab: boolean) => {
        const avatar = who(look)
        const f = buildFigure(avatar, { grain: G, line: 2.6 })
        f.pose({ ...jointsAt({ pose: 0, idle: 0, time: 0 }), twist: jab ? 0.35 : -0.15, bow: 0.16, outL: 0.25, fwdL: jab ? 1.45 : 0.75, bendL: jab ? 0.12 : 2.0, inL: 0.1, outR: 0.3, fwdR: 0.7, bendR: 2.05, inR: 0.35, thighL: 0.5, kneeL: 0.5, thighR: -0.28, kneeR: 0.4, splayL: 0.14, splayR: 0.16, hipY: STAND - 0.07 })
        /* Gloves go on last, over the hands. */
        f.object.traverse((node) => {
          if (node.type === 'Bone' && node.children.some((c) => c.type === 'Group') && Math.abs(node.position.y + 0.27) < 0.001) (node.children.find((c) => c.type === 'Group') as Group).add(at(glove(mitts), [0, -0.05, 0.01], [Math.PI, 0, 0], 0.95))
        })
        return f.object
      }
      const ringside = new Group()
      put(ringside, box, C(INKS.blue), [0, -0.15, 0], [0, 0, 0], [3.5, 0.3, 3.1])
      for (const [x, z] of [[-1.65, -1.45], [1.65, -1.45]] as const) put(ringside, drum, C(INKS.ink), [x, 0.75, z], [0, 0, 0], [0.06, 1.5, 0.06])
      for (const [y, colour] of [[0.55, INKS.card], [0.95, INKS.red], [1.35, INKS.card]] as const) put(ringside, drum, C(colour), [0, y, -1.45], [0, 0, Math.PI / 2], [0.028, 3.3, 0.028])
      return { objects: [ringside, at(boxer({ skin: INKY, hair: 1, top: 0, topColour: 4, bottom: 1, bottomColour: 11, shoes: 1, shoeColour: 5 }, INKS.red, true), [-0.5, 0, 0.1], [0, 1.45, 0]), at(boxer({ skin: 2, hair: 9, hairColour: 0, top: 0, topColour: 5, bottom: 1, bottomColour: 4, shoes: 1, shoeColour: 0, expression: 4 }, INKS.blue, false), [0.55, 0, 0.1], [0, -1.5, 0])], camera: look([1.2, 3.4, 9], [0, 0.78, 0], 19.5, 0.75) }
    },
  },
]

/* ── the covers of spaces ── three inkings each ─────────────────────────── */
type Inking = { ground: string; a: string; b: string; c: string; shadow: string }
const INKINGS: [Inking, Inking, Inking] = [
  { ground: INKS.paper, a: INKS.blue, b: INKS.red, c: INKS.ink, shadow: INKS.ink },
  { ground: INKS.red, a: INKS.paper, b: INKS.ink, c: INKS.blue, shadow: '#4d1109' },
  { ground: INKS.blue, a: INKS.paper, b: INKS.gold, c: INKS.red, shadow: '#0a0f5c' },
]
const edgeOf = (colour: string) => mix(colour, INKS.ink, 0.45)
const S = [900, 720] as const
const A = S[0] / S[1]
const covers: Record<string, (k: Inking) => ReturnType<Picture['make']>> = {
  friends: (k) => {
    const cast: Partial<Avatar>[] = [{ skin: 3, hair: 3, hairColour: 0, top: 1, topColour: 5 }, { skin: INKY, hair: 8, hairColour: 0, top: 0, topColour: 4, bottomColour: 5 }, { skin: 1, hair: 2, hairColour: 9, top: 3, topColour: 1, bottomColour: 5 }, { skin: 4, hat: 2, hatColour: 5, hair: 1, top: 2, topColour: 0, bottomColour: 5 }, { skin: 2, hair: 4, hairColour: 0, top: 3, topColour: 5, bottomColour: 11 }]
    return { objects: [table(1.35, k.a, edgeOf(k.a)), ...round(cast, [0, -0.92, 0.92, -1.75, 1.75], 1.35, k.c), at(mug(INKS.card), [-0.5, 0.765, 0.2], [0, 0.5, 0], 0.24), at(mug(INKS.card), [0.55, 0.765, -0.35], [0, 2, 0], 0.24), at(card('heart', '7', INKS.card, INKS.red), [0.1, 0.765, 0.3], [0, 0.5, 0], 0.34), at(card('club', 'K'), [0.35, 0.767, 0.45], [0, 0.1, 0], 0.34)], camera: look([0, 6.6, 9], [0, 0.6, 0.15], 19, A) }
  },
  couple: (k) => ({ floor: [board(k.ground, k.ground === INKS.paper ? INKS.ink : mix(k.ground, INKS.ink, 0.42), 1.1)], objects: [at(piece('king', k.c === INKS.ink ? INKS.ink : k.a), [-0.62, 0, 0.1], [0, 0.4, 0.07], 1.55), at(piece('queen', k.b), [0.5, 0, 0.35], [0, 0, -0.06], 1.5)], camera: iso(5.2, A, [0, 1.1, 0], 0.42, 0.42) }),
  study: (k) => ({ objects: [at(book(2.1, 0.36, 1.5, k.b), [0, 0, 0], [0, 0.2, 0]), at(book(1.9, 0.3, 1.4, k.a), [0.05, 0.36, 0], [0, -0.15, 0]), at(book(1.95, 0.42, 1.35, k.c), [-0.05, 0.66, 0], [0, 0.35, 0]), at(book(1.6, 0.26, 1.2, INKS.gold), [0, 1.08, 0], [0, 0.0, 0]), at(mug(INKS.card), [0.1, 1.34, 0], [0, -0.6, 0], 0.95), at(lamp(k.a === INKS.paper ? INKS.red : INKS.gold, INKS.ink), [-2.0, 0, -0.7]), at(pencil(k.b, 1.7), [1.75, 0.14, 1.2], [Math.PI / 2, 0, 0.9], 0.8)], camera: iso(5, A, [-0.2, 0.95, 0], 0.5, 0.52) }),
  family: (k) => ({ objects: [at(house(INKS.card, k.b, 1.5), [-0.2, 0, -0.5], [0, 0, 0], 2), at(person({ skin: 4, hair: 4, hairColour: 0, top: 3, topColour: 1, bottom: 2, bottomColour: 5 }), [1.75, 0, 0.7], [0, 0.3, 0]), at(person({ skin: 4, hair: 1, hairColour: 4, top: 1, topColour: 0, bottomColour: 5, pose: 1 }), [2.45, 0, 0.35], [0, 0.1, 0]), at(person({ skin: 3, hair: 5, hairColour: 0, top: 0, topColour: 11, bottom: 1, bottomColour: 5 }), [1.35, 0, 1.45], [0, 0.4, 0], 0.6)], camera: iso(5.4, A, [0.55, 1.05, 0], 0.4, 0.42) }),
  team: (k) => ({ objects: Array.from({ length: 8 }, (_, i) => at(domino(i % 3 === 0 ? k.b : i % 3 === 1 ? INKS.card : k.c === INKS.ink ? INKS.ink : k.a, i % 3 === 2 && k.c === INKS.ink ? INKS.card : INKS.ink, [((i * 2) % 6) + 1, ((i * 3) % 6) + 1]), [-2.6 + i * 0.72, 0, Math.sin(i * 0.5) * 0.5], [0, Math.PI / 2 - 0.25 + i * 0.06, 0], 1.15)).map((d, i) => { d.rotation.order = 'YXZ'; d.rotation.x = Math.max(0, 1.0 - i * 0.3); return d }), camera: iso(5, A, [0.1, 0.5, 0], 0.7, 0.5) }),
  gaming: (k) => ({ floor: [board(k.ground, k.ground === INKS.paper ? INKS.ink : mix(k.ground, INKS.ink, 0.42), 1)], objects: [at(die(k.b, INKS.card === k.b ? INKS.ink : INKS.card, [6, 4, 2], 1.25), [-0.8, 0, 0.3], [0, 0.35, 0]), at(die(INKS.card, INKS.ink, [3, 5, 1], 0.8), [0.95, 0, 1.0], [0, -0.3, 0]), at(piece('knight', k.a === INKS.paper ? INKS.ink : k.a), [1.1, 0, -0.9], [0, 0.4, 0], 1.45), at(piece('rook', INKS.card), [-1.9, 0, -1.2], [0, 0, 0], 1.2)], camera: iso(5.4, A, [0, 0.7, 0], 0.5, 0.56) }),
  creator: (k) => ({ floor: [disc(1.7, k.a === INKS.blue ? INKS.gold : INKS.card)], objects: [at(person({ skin: INKY, hair: 8, hairColour: 0, top: 3, topColour: k.a === INKS.blue ? 0 : 11, bottom: 3, bottomColour: 5, shoeColour: 5 }, { outL: 1.1, fwdL: 0.4, bendL: 0.6, outR: 0.2, fwdR: 1.0, bendR: 1.75, headX: -0.08 }), [0, 0, 0], [0, 0.25, 0], 1.1), at(television(k.b, INKS.sky, (c, w, h) => { c.fillStyle = INKS.blue; c.beginPath(); c.arc(w * 0.3, h * 0.4, w * 0.16, 0, 7); c.fill(); c.fillStyle = INKS.ink; c.fillRect(0, h * 0.7, w, h) }), [-1.55, 0, -0.9], [0, 0.45, 0], 0.62), at(piece('pawn', INKS.card), [1.5, 0, 0.9], [0, 0, 0], 0.8), at(piece('pawn', k.c), [2.0, 0, 0.35], [0, 0, 0], 0.8), at(piece('pawn', INKS.card), [0.95, 0, 1.45], [0, 0, 0], 0.8)], camera: iso(5, A, [0.1, 0.9, 0], 0.35, 0.44) }),
}
const spaces: Picture[] = Object.entries(covers).flatMap(([kind, make]) => INKINGS.map((k, i) => ({ name: `space-${kind}-${i}`, width: S[0], height: S[1], ground: k.ground, shadow: k.shadow, make: () => make(k) })))

/* ── pictures for pages ─────────────────────────────────────────────────── */
const skyline = (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = INKS.red
  c.beginPath()
  c.arc(w * 0.66, h * 0.42, w * 0.17, 0, 7)
  c.fill()
  c.fillStyle = INKS.ink
  c.beginPath()
  c.moveTo(0, h * 0.74)
  c.quadraticCurveTo(w * 0.25, h * 0.5, w * 0.5, h * 0.72)
  c.quadraticCurveTo(w * 0.75, h * 0.56, w, h * 0.7)
  c.lineTo(w, h)
  c.lineTo(0, h)
  c.fill()
}
const W = [1200, 900] as const
const pages: Picture[] = [
  { name: 'do-watch', width: W[0], height: W[1], ground: INKS.red, shadow: INKS.ink, make: () => ({ objects: [at(television(INKS.card, INKS.sky, skyline), [-0.2, 0, -0.5], [0, 0.12, 0], 1.15), at(mug(INKS.blue), [1.95, 0, 0.9], [0, -0.5, 0], 0.9), at(piece('pawn', INKS.ink), [-1.7, 0, 1.45], [0, 0, 0], 0.85), at(piece('pawn', INKS.paper), [-0.85, 0, 1.75], [0, 0, 0], 0.85), at(piece('pawn', INKS.blue), [0.0, 0, 1.95], [0, 0, 0], 0.85)], camera: iso(5.2, 4 / 3, [0, 0.95, 0.2], 0.42, 0.48) }) },
  { name: 'do-listen', width: W[0], height: W[1], ground: INKS.gold, shadow: INKS.ink, make: () => { const g = games.find((p) => p.name === 'game-songquiz')!.make(); return { ...g, camera: iso(5.2, 4 / 3, [0.15, 0.3, 0.35], 0.55, 0.72) } } },
  { name: 'do-play', width: W[0], height: W[1], ground: INKS.paper, shadow: INKS.ink, make: () => ({ floor: [board(INKS.paper, INKS.blue, 1)], objects: [at(piece('knight', INKS.ink), [-1.5, 0, -0.5], [0, 0.5, 0], 1.3), at(piece('queen', INKS.red), [0.5, 0, -0.5], [0, 0, 0], 1.3), at(piece('pawn', INKS.card), [-0.5, 0, 0.5], [0, 0, 0], 1.2), at(die(INKS.card, INKS.ink, [5, 3, 6], 0.75), [1.5, 0, 0.7], [0, 0.4, 0]), at(piece('rook', INKS.card), [-2.5, 0, 1.5], [0, 0, 0], 1.2), at(piece('pawn', INKS.ink), [2.5, 0, -0.5], [0, 0, 0], 1.2)], camera: iso(5.2, 4 / 3, [0, 0.6, 0], 0.5, 0.58) }) },
  { name: 'do-study', width: W[0], height: W[1], ground: INKS.sage, shadow: INKS.ink, make: () => ({ ...covers.study!({ ground: INKS.sage, a: INKS.blue, b: INKS.red, c: INKS.ink, shadow: INKS.ink }) }) },
  { name: 'page-commons', width: 1500, height: 900, ground: INKS.blue, shadow: '#0a0f5c', make: () => {
    const door = (colour: string, open: number) => {
      const g = new Group()
      put(g, box, C(INKS.ink), [0, 1.12, -0.04], [0, 0, 0], [1.16, 2.24, 0.06])
      for (const x of [-0.6, 0.6]) put(g, box, C(INKS.card), [x, 1.12, 0], [0, 0, 0], [0.1, 2.3, 0.16])
      put(g, box, C(INKS.card), [0, 2.29, 0], [0, 0, 0], [1.3, 0.1, 0.16])
      const leaf = new Group()
      put(leaf, box, C(colour), [0.54, 1.1, 0], [0, 0, 0], [1.08, 2.18, 0.06])
      put(leaf, ball, C(INKS.gold), [0.95, 1.08, 0.07], [0, 0, 0], 0.05)
      leaf.position.set(-0.54, 0, 0.04)
      leaf.rotation.y = -open
      g.add(leaf)
      return g
    }
    return { objects: [at(door(INKS.red, 1.15), [-2.4, 0, 0]), at(door(INKS.gold, 0.7), [-0.7, 0, 0]), at(door(INKS.card, 1.35), [1, 0, 0]), at(door(INKS.red, 0.5), [2.7, 0, 0]), at(person({ skin: INKY, hair: 4, hairColour: 0, top: 1, topColour: 5, bottom: 3, bottomColour: 4 }, { thighL: 0.35, thighR: -0.3, kneeR: 0.3, fwdR: 0.4, fwdL: -0.3 }), [-1.5, 0, 1.0], [0, 2.6, 0]), at(person({ skin: 2, hair: 2, hairColour: 9, outer: 2, outerColour: 1, top: 0, topColour: 5, bottomColour: 5 }, { thighR: 0.35, thighL: -0.3, kneeL: 0.3, outR: 1.9, inR: -0.4 }), [1.85, 0, 1.1], [0, 0.2, 0])], camera: look([1.6, 4.2, 10.5], [0.15, 1.02, 0.2], 18, 1500 / 900) } } },
  { name: 'page-lost', width: W[0], height: W[1], ground: INKS.paper, shadow: INKS.ink, make: () => ({ floor: [board(INKS.paper, INKS.ink, 1.2)], objects: [at(piece('king', INKS.red), [-1.9, 0.4, 0.9], [0, 0.5, -Math.PI / 2 + 0.06], 1.35), at(piece('pawn', INKS.blue), [1.9, 0, -0.9], [0, 0, 0], 1.3)], camera: iso(5.2, 4 / 3, [0.2, 0.4, 0], 0.45, 0.62) }) },
]

export const PICTURES: Picture[] = [...games, ...spaces, ...pages]
