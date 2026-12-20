import { BoxGeometry, CatmullRomCurve3, CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, SRGBColorSpace, TubeGeometry, Vector3, type Object3D } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

import { ball, bead, dome, drum, ring, turned, wire } from '../../src/features/avatar/figure/forms'
import { pawn as pawnShape } from '../../src/features/avatar/figure/figure'
import { put, type Triple } from '../../src/features/avatar/figure/put'
import { INKS } from '../../src/features/print/inks'
import { flat, ink } from '../../src/features/print/shader'

/** The props cupboard: everything that appears in a COVEN illustration. */
export const G = 0.5
export const C = (colour: string, o = {}) => ink(colour, { contour: 2.4, grain: G, inside: true, ...o })
const box = new BoxGeometry(1, 1, 1)
export const at = <T extends Object3D>(o: T, p: Triple, turn: Triple = [0, 0, 0], size = 1) => {
  o.position.set(...p)
  o.rotation.set(...turn)
  o.scale.multiplyScalar(size)
  return o
}
const rounded = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, r)

const FOOT: [number, number][] = [[0, 0], [0.36, 0], [0.38, 0.09], [0.32, 0.15], [0.3, 0.22]]
const rook = turned([...FOOT, [0.2, 0.32], [0.17, 0.72], [0.2, 0.86], [0.3, 0.9], [0.31, 1.02], [0.31, 1.2], [0, 1.2]])
const bishop = turned([...FOOT, [0.19, 0.32], [0.12, 0.72], [0.12, 0.82], [0.24, 0.87], [0.13, 0.92], [0.22, 1.08], [0.2, 1.26], [0.09, 1.44], [0.05, 1.47], [0.075, 1.53], [0, 1.59]])
const queen = turned([...FOOT, [0.2, 0.32], [0.13, 0.82], [0.13, 0.96], [0.26, 1.02], [0.14, 1.08], [0.2, 1.3], [0.32, 1.52], [0.2, 1.5], [0.1, 1.56], [0, 1.6]])
const king = turned([...FOOT, [0.2, 0.32], [0.14, 0.86], [0.14, 1.0], [0.27, 1.06], [0.15, 1.12], [0.22, 1.34], [0.28, 1.52], [0.14, 1.6], [0, 1.62]])
const knightFoot = turned([...FOOT, [0.24, 0.3], [0, 0.32]])
const knightHead = (() => {
  const s = new Shape()
  s.moveTo(-0.2, 0.28)
  s.bezierCurveTo(-0.24, 0.6, -0.02, 0.66, -0.02, 0.86)
  s.bezierCurveTo(-0.12, 0.84, -0.22, 0.7, -0.34, 0.74)
  s.bezierCurveTo(-0.44, 0.78, -0.44, 0.9, -0.36, 0.98)
  s.lineTo(-0.16, 1.28)
  s.bezierCurveTo(-0.12, 1.38, -0.06, 1.42, 0.0, 1.42)
  s.lineTo(0.05, 1.56)
  s.lineTo(0.14, 1.4)
  s.bezierCurveTo(0.36, 1.28, 0.4, 0.94, 0.33, 0.68)
  s.bezierCurveTo(0.29, 0.5, 0.24, 0.42, 0.26, 0.28)
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 5, curveSegments: 20 })
  g.translate(0, 0, -0.08)
  return g
})()

export type PieceName = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king'
export function piece(name: PieceName, colour: string): Group {
  const g = new Group()
  const m = C(colour)
  if (name === 'pawn') put(g, pawnShape, m, [0, 0, 0], [0, 0, 0], 1.15)
  if (name === 'bishop') put(g, bishop, m)
  if (name === 'queen') {
    put(g, queen, m)
    for (let i = 0; i < 8; i += 1) put(g, bead, m, [Math.sin((i / 8) * 6.283) * 0.3, 1.55, Math.cos((i / 8) * 6.283) * 0.3], [0, 0, 0], 0.052)
  }
  if (name === 'king') {
    put(g, king, m)
    put(g, box, m, [0, 1.76, 0], [0, 0, 0], [0.085, 0.3, 0.085])
    put(g, box, m, [0, 1.8, 0], [0, 0, 0], [0.24, 0.085, 0.085])
  }
  if (name === 'rook') {
    put(g, rook, m)
    for (let i = 0; i < 5; i += 1) put(g, box, m, [Math.sin((i / 5) * 6.283) * 0.255, 1.25, Math.cos((i / 5) * 6.283) * 0.255], [0, (i / 5) * 6.283, 0], [0.17, 0.12, 0.1])
  }
  if (name === 'knight') {
    put(g, knightFoot, m)
    put(g, knightHead, m)
    for (const s of [-1, 1]) put(g, bead, C(INKS.paper), [-0.08, 1.12, s * 0.15], [0, 0, 0], 0.028)
  }
  return g
}

const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] }
export function die(colour: string, pips: string, faces = [5, 3, 6], size = 0.6): Group {
  const g = new Group()
  put(g, rounded(size, size, size, size * 0.13), C(colour), [0, size / 2, 0])
  const k = size * 0.25
  const e = size / 2 + 0.002
  const dot = flat(pips, true)
  for (const [a, b] of PIPS[faces[0]!]!) put(g, drum, dot, [a * k, size + 0.002, b * k], [0, 0, 0], [size * 0.085, 0.004, size * 0.085])
  for (const [a, b] of PIPS[faces[1]!]!) put(g, drum, dot, [a * k, size / 2 + b * k, e], [Math.PI / 2, 0, 0], [size * 0.085, 0.004, size * 0.085])
  for (const [a, b] of PIPS[faces[2]!]!) put(g, drum, dot, [e, size / 2 + b * k, a * k], [0, 0, Math.PI / 2], [size * 0.085, 0.004, size * 0.085])
  return g
}
export function domino(colour: string, pips: string, ends: [number, number]): Group {
  const g = new Group()
  put(g, rounded(0.56, 1.12, 0.17, 0.05), C(colour), [0, 0.56, 0])
  const dot = flat(pips, true)
  put(g, box, dot, [0, 0.56, 0.087], [0, 0, 0], [0.42, 0.018, 0.004])
  ends.forEach((n, i) => PIPS[n]!.forEach(([a, b]) => put(g, drum, dot, [a * 0.14, 0.28 + i * 0.56 + b * 0.14, 0.087], [Math.PI / 2, 0, 0], [0.047, 0.004, 0.047])))
  return g
}

/** A flat face with something printed on it. */
export function printed(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, ppu = 420): Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * ppu)
  canvas.height = Math.round(h * ppu)
  draw(canvas.getContext('2d')!, canvas.width, canvas.height)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 16
  return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true }))
}
export const SUIT: Record<string, string> = { spade: '♠', heart: '♥', club: '♣', diamond: '♦' }
export function card(suit: string, value: string, colour: string = INKS.card, mark: string = INKS.ink): Group {
  const g = new Group()
  put(g, rounded(0.7, 0.02, 1, 0.01), C(colour), [0, 0.01, 0])
  const face = printed(0.66, 0.96, (c, w, h) => {
    c.fillStyle = mark
    c.textAlign = 'center'
    c.font = `${w * 0.62}px serif`
    c.fillText(SUIT[suit]!, w / 2, h * 0.62)
    c.font = `${w * 0.25}px Gloock`
    c.fillText(value, w * 0.14, h * 0.17)
    c.save()
    c.translate(w * 0.86, h * 0.83)
    c.rotate(Math.PI)
    c.fillText(value, 0, 0)
    c.restore()
  })
  face.rotation.x = -Math.PI / 2
  face.position.y = 0.022
  g.add(face)
  return g
}
export function tile(letter: string, colour: string, text: string, size = 0.62): Group {
  const g = new Group()
  put(g, rounded(size, 0.2, size, 0.05), C(colour), [0, 0.1, 0])
  const face = printed(size, size, (c, w, h) => {
    c.fillStyle = text
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `${w * 0.74}px Gloock`
    c.fillText(letter, w / 2, h * 0.53)
  })
  face.rotation.x = -Math.PI / 2
  face.position.y = 0.203
  g.add(face)
  return g
}

export function pencil(colour: string, length = 3): Group {
  const g = new Group()
  put(g, turned([[0, 0], [0.012, 0.01], [0.05, 0.13]], 0, 6), C(INKS.ink))
  put(g, turned([[0.05, 0.13], [0.17, 0.45]], 0, 6), C(INKS.card))
  put(g, turned([[0.17, 0.45], [0.17, 0.46], [0.17, length]], 0, 6), C(colour))
  put(g, drum, C(INKS.gold), [0, length + 0.1, 0], [0, 0, 0], [0.172, 0.22, 0.172])
  put(g, drum, C(INKS.pink), [0, length + 0.3, 0], [0, 0, 0], [0.16, 0.22, 0.16])
  put(g, dome, C(INKS.pink), [0, length + 0.41, 0], [0, 0, 0], [0.16, 0.08, 0.16])
  return g
}
export function pen(body: string, cap: string): Group {
  const g = new Group()
  put(g, turned([[0, 0], [0.02, 0.02], [0.07, 0.3]]), C(INKS.ink))
  put(g, turned([[0.07, 0.3], [0.13, 0.42], [0.14, 0.6], [0.14, 2]]), C(body))
  put(g, drum, C(INKS.gold), [0, 1.55, 0], [0, 0, 0], [0.152, 0.08, 0.152])
  put(g, drum, C(cap), [0, 2.1, 0], [0, 0, 0], [0.16, 1.05, 0.16])
  put(g, dome, C(cap), [0, 2.62, 0], [0, 0, 0], [0.16, 0.1, 0.16])
  put(g, rounded(0.06, 0.8, 0.05, 0.02), C(INKS.gold), [0.0, 2.15, 0.19])
  return g
}
export function tubeLine(points: Triple[], radius: number, colour: string, o = {}): Mesh {
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 160, radius, 12), C(colour, o))
}
export function book(w: number, h: number, d: number, colour: string): Group {
  const g = new Group()
  put(g, rounded(w, 0.05, d, 0.02), C(colour), [0, 0.025, 0])
  put(g, rounded(w, 0.05, d, 0.02), C(colour), [0, h - 0.025, 0])
  put(g, rounded(0.06, h, d, 0.025), C(colour), [-w / 2 + 0.02, h / 2, 0])
  put(g, box, C(INKS.card), [0.01, h / 2, 0], [0, 0, 0], [w - 0.09, h - 0.1, d - 0.1])
  return g
}
export function mug(colour: string, drink: string = INKS.ink): Group {
  const g = new Group()
  put(g, turned([[0, 0], [0.24, 0], [0.26, 0.04], [0.26, 0.56], [0.225, 0.56], [0.22, 0.1], [0, 0.1]]), C(colour))
  put(g, drum, flat(drink, true), [0, 0.47, 0], [0, 0, 0], [0.224, 0.01, 0.224])
  put(g, ring, C(colour), [0.31, 0.29, 0], [0, 0, 0], [0.13, 0.16, 0.18])
  return g
}
export function record(label: string, size = 1.2): Group {
  const g = new Group()
  put(g, drum, C(INKS.ink, { contour: 3 }), [0, 0.02, 0], [0, 0, 0], [size, 0.04, size])
  for (const r of [0.92, 0.82, 0.72, 0.62, 0.52]) put(g, wire, flat('#4a443a', true), [0, 0.041, 0], [Math.PI / 2, 0, 0], [size * r, size * r, 0.02])
  put(g, drum, flat(label, true), [0, 0.045, 0], [0, 0, 0], [size * 0.36, 0.01, size * 0.36])
  put(g, drum, flat(INKS.ink, true), [0, 0.052, 0], [0, 0, 0], [size * 0.04, 0.01, size * 0.04])
  return g
}
export function lamp(shade: string, stem: string): Group {
  const g = new Group()
  put(g, drum, C(stem), [0, 0.04, 0], [0, 0, 0], [0.5, 0.08, 0.5])
  put(g, drum, C(stem), [0, 1.1, 0], [0, 0, 0], [0.045, 2.1, 0.045])
  put(g, turned([[0.75, 0], [0.73, 0.03], [0.34, 0.72], [0.3, 0.72], [0.69, 0.03]]), C(shade), [0, 1.75, 0])
  return g
}
export function television(body: string, screen: string, draw?: (c: CanvasRenderingContext2D, w: number, h: number) => void): Group {
  const g = new Group()
  put(g, rounded(2.5, 1.8, 1.1, 0.18), C(body), [0, 1.2, 0])
  put(g, rounded(1.78, 1.4, 0.06, 0.03), C(INKS.ink), [-0.22, 1.2, 0.55])
  const face = printed(1.62, 1.24, (c, w, h) => {
    c.fillStyle = screen
    c.beginPath()
    c.roundRect(0, 0, w, h, w * 0.12)
    c.fill()
    c.clip()
    draw?.(c, w, h)
  })
  face.position.set(-0.22, 1.2, 0.585)
  g.add(face)
  for (const y of [1.68, 1.32]) put(g, drum, C(INKS.card), [0.96, y, 0.57], [Math.PI / 2, 0, 0], [0.12, 0.08, 0.12])
  for (let i = 0; i < 4; i += 1) put(g, box, flat(INKS.ink, true), [0.96, 0.98 - i * 0.1, 0.556], [0, 0, 0], [0.32, 0.035, 0.01])
  for (const [x, z] of [[-1, 0.35], [1, 0.35], [-1, -0.35], [1, -0.35]] as const) put(g, turned([[0, 0], [0.035, 0], [0.065, 0.36], [0, 0.36]]), C(INKS.ink), [x, 0, z], [0, 0, x * 0.16])
  for (const s of [-1, 1]) put(g, drum, C(INKS.ink), [s * 0.32, 2.5, -0.1], [0, 0, -s * 0.55], [0.018, 1.1, 0.018])
  return g
}
export function pin(colour: string): Group {
  const g = new Group()
  put(g, turned([[0, 0], [0.05, 0.12], [0.5, 1.2], [0.72, 1.72], [0.7, 2.1], [0.5, 2.42], [0.2, 2.56], [0, 2.58]]), C(colour))
  put(g, ball, C(INKS.card), [0, 1.82, 0.5], [0, 0, 0], [0.3, 0.3, 0.26])
  return g
}
export function house(wall: string, roof: string, w = 0.9): Group {
  const g = new Group()
  put(g, box, C(wall), [0, 0.32, 0], [0, 0, 0], [w, 0.64, 0.8])
  const s = new Shape()
  s.moveTo(-0.52, 0)
  s.lineTo(0, 0.5)
  s.lineTo(0.52, 0)
  s.closePath()
  const r = new ExtrudeGeometry(s, { depth: w + 0.14, bevelEnabled: false })
  put(g, r, C(roof), [-(w + 0.14) / 2, 0.62, 0], [0, Math.PI / 2, 0])
  put(g, box, flat(INKS.ink, true), [w * 0.12, 0.19, 0.402], [0, 0, 0], [0.18, 0.38, 0.01])
  put(g, box, flat(INKS.ink, true), [-w * 0.24, 0.36, 0.402], [0, 0, 0], [0.16, 0.18, 0.01])
  put(g, box, C(roof), [-w * 0.25, 1.05, -0.1], [0, 0, 0], [0.13, 0.4, 0.13])
  return g
}
export function bottle(glass: string, label: string): Group {
  const g = new Group()
  put(g, turned([[0, 0], [0.26, 0], [0.29, 0.05], [0.29, 0.95], [0.25, 1.15], [0.1, 1.4], [0.085, 1.78], [0.1, 1.8], [0.1, 1.88], [0, 1.88]]), C(glass))
  put(g, turned([[0.293, 0.28], [0.297, 0.3], [0.297, 0.78], [0.293, 0.8]]), C(label))
  return g
}
export function glove(colour: string): Group {
  const g = new Group()
  put(g, ball, C(colour), [0, 0.02, 0], [0, 0, 0], [0.1, 0.115, 0.095])
  put(g, ball, C(colour), [0.055, 0.0, 0.065], [0, 0, 0.3], [0.045, 0.075, 0.045])
  put(g, drum, C(INKS.card), [0, 0.12, 0], [0, 0, 0], [0.066, 0.08, 0.066])
  return g
}
