import { useSyncExternalStore } from 'react'

import { BONE, CLOTH, SUITS } from '@/features/deck/inks'
import bodiesUrl from './art/bodies.json?url'
import headsUrl from './art/heads.json?url'
import { DYES, encodeLook, ON_A_ROOK, SKINS, type Look } from './look'

/**
 * How a person is drawn.
 *
 * Everybody is one body and one head on the same neck, in one set of
 * coordinates: about 3,000 tall standing up. The shapes are path data, one path
 * per colour, and nothing here ever comes from outside the app.
 */
type Part = { /** The lines. */ i: string; /** Paper under the lines. */ f?: string }
type Shape = Part & {
  /** Round the outside. */
  z: string
  /** Left, top, right, bottom. */
  b: [number, number, number, number]
  s?: string
}
type Body = Shape & { a?: string; t?: string; p?: string; w?: string; P?: string; W?: string }
type Hair = Shape & { h?: string; H?: string }
type Art = { bodies: Body[]; hair: Hair[]; face: Part[]; beard: Part[]; specs: Part[] }

/* ── The drawings, fetched once, the first time anybody is on screen ── */

let art: Art | null = null
let asked = false
const waiting = new Set<() => void>()

async function fetchArt(tries = 0): Promise<void> {
  try {
    const [bodies, heads] = await Promise.all([bodiesUrl, headsUrl].map(async (url) => {
      const reply = await fetch(url)
      if (!reply.ok) throw new Error(`${url}: ${reply.status}`)
      return reply.json()
    }))
    art = { bodies, ...heads } as Art
    waiting.forEach((tell) => tell())
  } catch {
    /* Until it arrives people are a square of their own colour, so keep trying quietly. */
    window.setTimeout(() => void fetchArt(tries + 1), Math.min(30_000, 1500 * 2 ** tries))
  }
}

function subscribe(tell: () => void) {
  waiting.add(tell)
  if (!asked) {
    asked = true
    void fetchArt()
  }
  return () => { waiting.delete(tell) }
}
export const useArt = () => useSyncExternalStore(subscribe, () => art)

/* ── Colours ── */

const LINE = '#0c0a0a'
const INK = SUITS.spades.field
/** Ink cloth is a shade lighter on a person, or its own folds would vanish. */
const cloth = (index: number) => (CLOTH[index] === INK ? '#332a2a' : CLOTH[index]!)
export const backOf = (look: Look) => CLOTH[look.back]!

/* ── Drawing ── */

const HEAD_X = 225
const path = (d: string | undefined, fill: string, more = '') => (d ? `<path d="${d}" fill="${fill}" fill-rule="evenodd"${more}/>` : '')
/** A cut-out's paper edge, so dark hair still shows on a dark floor. */
const edge = (d: string) => path(d, BONE, ` stroke="${BONE}" stroke-width="24" stroke-linejoin="round"`)

export function drawBody(look: Look, { bodies }: Art) {
  const body = bodies[look.pose]!
  const [top, legs] = [cloth(look.top), cloth(look.legs)]
  const under = top === BONE ? '#332a2a' : BONE
  const shoes = legs === BONE ? '#332a2a' : BONE
  const stool = look.pose === ON_A_ROOK
    ? '<g transform="translate(40 1400) scale(5.4 6.96)"><path d="M12 0h22v14h15V0h22v14h15V0h22v34l-14 12v50l16 14v20H10v-20l16-14V46L12 34z" fill="#a3222a"/><path d="M60 14h26V0h22v34l-14 12v50l16 14v20H60z" fill="#6d0f1a"/></g>'
    : ''
  return stool + edge(body.z) + path(body.a, top) + path(body.t, under) + path(body.p, legs) + path(body.w, shoes) + path(body.s, SKINS[look.skin]![1]) + path(body.i, LINE) + path(body.P, legs) + path(body.W, shoes)
}

export const drawHeadEdge = (look: Look, { hair }: Art) => edge(hair[look.hair]!.z)

export function drawHead(look: Look, { hair, face, beard, specs }: Art, pulling = look.face) {
  const head = hair[look.hair]!
  const dye = DYES[look.dye]![1]
  const part = (it: Part | undefined) => (it ? path(it.f, BONE) + path(it.i, LINE) : '')
  return path(head.s, SKINS[look.skin]![1]) + path(head.h, dye) + path(head.i, LINE) + path(head.H, dye) + part(face[pulling] ?? face[0]) + part(beard[look.beard - 1]) + part(specs[look.glasses - 1])
}

/** The space a figure takes up, on the drawing's own scale. */
function boxOf(look: Look, art: Art) {
  const [body, hair] = [art.bodies[look.pose]!, art.hair[look.hair]!]
  return {
    left: Math.min(body.b[0], hair.b[0] + HEAD_X) - 16,
    top: hair.b[1] - 16,
    right: Math.max(body.b[2], hair.b[2] + HEAD_X) + 16,
    bottom: body.b[3] + 14,
  }
}

/** How wide somebody is, as a share of how tall a person standing is. */
export function figureWidth(look: Look, art: Art) {
  const { left, right } = boxOf(look, art)
  return (right - left) / 3000
}

/** Everything of somebody, in the four layers a figure moves separately. */
export function drawFigure(look: Look, art: Art, pulling?: number) {
  return { box: boxOf(look, art), headEdge: drawHeadEdge(look, art), body: drawBody(look, art), head: drawHead(look, art, pulling) }
}

/** The space somebody will take up, dashed round the edge. */
export function drawGhost(look: Look, art: Art) {
  const [body, hair] = [art.bodies[look.pose]!, art.hair[look.hair]!]
  const shape = `<path d="${body.z}"/><path transform="translate(${HEAD_X} 0)" d="${hair.z}"/>`
  return {
    box: boxOf(look, art),
    /* Dashes first and the filling on top, so the two halves join without a line at the neck. */
    outline: `<g fill="none" stroke="currentColor" stroke-width="26" stroke-dasharray="46 40" stroke-linecap="round">${shape}</g><g fill="#1a1414" fill-opacity="0.94">${shape}</g>`,
  }
}

/**
 * Head and shoulders, as a picture.
 *
 * It is the same drawing as the whole figure, cut off at the chest, so whoever
 * you see at the table is who you see in a game. As an image the browser draws
 * it once and reuses it, however many times somebody is on the screen.
 */
const busts = new Map<string, string>()
export function bustUrl(look: Look, art: Art, shape: 'square' | 'card' = 'square') {
  const key = `${shape}${encodeLook(look)}`
  const known = busts.get(key)
  if (known) return known
  const crown = Math.min(0, art.hair[look.hair]!.b[1]) - 45
  /* Down to the collar, however high the hair goes. */
  const side = 665 - crown
  const view = shape === 'square' ? `${463 - side / 2} ${crown} ${side} ${side}` : `20 ${crown - 110} 890 1246`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="400" height="${shape === 'square' ? 400 : 560}"><g transform="translate(${HEAD_X} 0)">${drawHeadEdge(look, art)}</g>${drawBody(look, art)}<g transform="translate(${HEAD_X} 0)">${drawHead(look, art)}</g></svg>`
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  busts.set(key, url)
  return url
}
