/**
 * What can be on a whiteboard, and the geometry of finding, moving and
 * rubbing it out. No drawing and no network in here.
 *
 * Every page is 1600 by 1200 for everybody. Screens differ; the page doesn't.
 */
export const PAGE = { width: 1600, height: 1200 }

export type Paper = 'plain' | 'lines' | 'grid' | 'dots'
export type ShapeKind = 'line' | 'arrow' | 'box' | 'oval'

export type InkData = { c: string; w: number; hl?: 1; /** x, y, pressure, over and over. */ p: number[] }
export type ShapeData = { s: ShapeKind; c: string; w: number; x1: number; y1: number; x2: number; y2: number }
export type TextData = { c: string; t: string; x: number; y: number; w: number; size: number }
export type PictureData = { x: number; y: number; w: number; h: number; file: string }

export type Item = { id: string; z: number } & (
  | { kind: 'ink'; data: InkData }
  | { kind: 'shape'; data: ShapeData }
  | { kind: 'text'; data: TextData }
  | { kind: 'picture'; data: PictureData }
)

export type Box = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }

const round = (n: number) => Math.round(n * 10) / 10
export const tidyPoint = (x: number, y: number, pressure: number) => [round(x), round(y), Math.round(pressure * 100) / 100]

export const LINE_HEIGHT = 1.25
/** How many lines a piece of text runs to depends on the font, so whoever draws it says. */
export type LinesOf = (data: TextData) => number

const boxes = new WeakMap<object, Box>()

/** The space something takes up, ink width and all. */
export function boxOf(item: Item, lines: LinesOf): Box {
  const kept = boxes.get(item.data)
  if (kept) return kept
  const box = measure(item, lines)
  boxes.set(item.data, box)
  return box
}
function measure(item: Item, lines: LinesOf): Box {
  if (item.kind === 'picture') return { x: item.data.x, y: item.data.y, w: item.data.w, h: item.data.h }
  if (item.kind === 'text') return { x: item.data.x, y: item.data.y, w: item.data.w, h: lines(item.data) * item.data.size * LINE_HEIGHT }
  const half = item.data.w / 2 + (item.kind === 'shape' && item.data.s === 'arrow' ? item.data.w * 2 : 0)
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  const take = (x: number, y: number) => {
    left = Math.min(left, x); right = Math.max(right, x)
    top = Math.min(top, y); bottom = Math.max(bottom, y)
  }
  if (item.kind === 'shape') { take(item.data.x1, item.data.y1); take(item.data.x2, item.data.y2) }
  else for (let i = 0; i < item.data.p.length; i += 3) take(item.data.p[i]!, item.data.p[i + 1]!)
  return { x: left - half, y: top - half, w: right - left + half * 2, h: bottom - top + half * 2 }
}

export function around(items: Item[], lines: LinesOf): Box | null {
  if (!items.length) return null
  const all = items.map((item) => boxOf(item, lines))
  const x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y))
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y }
}

const inBox = (at: Point, box: Box, slack = 0) => at.x >= box.x - slack && at.x <= box.x + box.w + slack && at.y >= box.y - slack && at.y <= box.y + box.h + slack

/** The line you'd follow with a finger to trace it. */
export function traceOf(item: Item): Point[] {
  if (item.kind === 'ink') {
    const out: Point[] = []
    for (let i = 0; i < item.data.p.length; i += 3) out.push({ x: item.data.p[i]!, y: item.data.p[i + 1]! })
    return out
  }
  if (item.kind === 'shape') {
    const { s, x1, y1, x2, y2 } = item.data
    if (s === 'line' || s === 'arrow') return [{ x: x1, y: y1 }, { x: x2, y: y2 }]
    if (s === 'box') return [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }, { x: x1, y: y1 }]
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2
    return Array.from({ length: 37 }, (_, i) => ({ x: cx + rx * Math.cos((i * Math.PI) / 18), y: cy + ry * Math.sin((i * Math.PI) / 18) }))
  }
  const { x, y, w } = item.data
  const h = item.kind === 'picture' ? item.data.h : item.data.size
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
}

function fromSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dy = b.y - a.y
  const long = dx * dx + dy * dy
  const t = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
function between(a: Point, b: Point, c: Point, d: Point) {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0
  return Math.min(fromSegment(a, c, d), fromSegment(b, c, d), fromSegment(c, a, b), fromSegment(d, a, b))
}

/** Whether a rubber going from `a` to `b` touches it. Only ink and shapes rub out; words and pictures are deleted. */
export function rubs(item: Item, a: Point, b: Point, reach: number, lines: LinesOf) {
  if (item.kind !== 'ink' && item.kind !== 'shape') return false
  const box = boxOf(item, lines)
  if (Math.max(a.x, b.x) < box.x - reach || Math.min(a.x, b.x) > box.x + box.w + reach || Math.max(a.y, b.y) < box.y - reach || Math.min(a.y, b.y) > box.y + box.h + reach) return false
  const trace = traceOf(item)
  const near = reach + item.data.w / 2
  if (trace.length === 1) return fromSegment(trace[0]!, a, b) <= near
  for (let i = 1; i < trace.length; i += 1) if (between(a, b, trace[i - 1]!, trace[i]!) <= near) return true
  return false
}

/** The topmost thing under a point, or null. */
export function topAt(items: Item[], at: Point, reach: number, lines: LinesOf): Item | null {
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i]!
    if (item.kind === 'text' || item.kind === 'picture' ? inBox(at, boxOf(item, lines)) : rubs(item, at, at, reach, lines)) return item
  }
  return null
}

export function insideLoop(at: Point, loop: Point[]) {
  let inside = false
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
    const a = loop[i]!, b = loop[j]!
    if (a.y > at.y !== b.y > at.y && at.x < ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Everything mostly inside a loop somebody drew. */
export function caught(items: Item[], loop: Point[], lines: LinesOf) {
  if (loop.length < 3) return []
  return items.filter((item) => {
    if (item.kind === 'text' || item.kind === 'picture') {
      const box = boxOf(item, lines)
      return insideLoop({ x: box.x + box.w / 2, y: box.y + box.h / 2 }, loop)
    }
    const trace = traceOf(item)
    return trace.filter((point) => insideLoop(point, loop)).length >= trace.length * 0.6
  })
}

/** Grown by `k` about `from`, then slid by `dx`, `dy`. */
export type Shift = { k: number; from: Point; dx: number; dy: number }

export function shifted(item: Item, { k, from, dx, dy }: Shift): Item {
  const X = (x: number) => round(from.x + (x - from.x) * k + dx)
  const Y = (y: number) => round(from.y + (y - from.y) * k + dy)
  switch (item.kind) {
    case 'ink': return { ...item, data: { ...item.data, w: item.data.w * k, p: item.data.p.map((n, i) => (i % 3 === 0 ? X(n) : i % 3 === 1 ? Y(n) : n)) } }
    case 'shape': return { ...item, data: { ...item.data, w: item.data.w * k, x1: X(item.data.x1), y1: Y(item.data.y1), x2: X(item.data.x2), y2: Y(item.data.y2) } }
    case 'text': return { ...item, data: { ...item.data, x: X(item.data.x), y: Y(item.data.y), w: item.data.w * k, size: item.data.size * k } }
    case 'picture': return { ...item, data: { ...item.data, x: X(item.data.x), y: Y(item.data.y), w: item.data.w * k, h: item.data.h * k } }
  }
}

export const inOrder = (items: Iterable<Item>) => [...items].sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1))

/** Where the page sits in the window: `s` pixels to a page unit, its corner at `x`, `y`. */
export type View = { s: number; x: number; y: number }
type Size = { w: number; h: number }

const EDGE = 14
export const fitScale = ({ w, h }: Size) => Math.max(0.05, Math.min((w - EDGE * 2) / PAGE.width, (h - EDGE * 2) / PAGE.height))
export const MOST = 10

/** Never lost off the side: centred when it's smaller than the window, held by its edges when it's bigger. */
export function settle(view: View, size: Size): View {
  const s = Math.max(fitScale(size), Math.min(MOST, view.s))
  const hold = (at: number, page: number, window: number) => (page + EDGE * 2 <= window ? (window - page) / 2 : Math.max(window - page - EDGE, Math.min(EDGE, at)))
  return { s, x: hold(view.x, PAGE.width * s, size.w), y: hold(view.y, PAGE.height * s, size.h) }
}
export function zoomed(view: View, by: number, at: Point, size: Size): View {
  const s = Math.max(fitScale(size), Math.min(MOST, view.s * by))
  const k = s / view.s
  return settle({ s, x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k }, size)
}
/** The part of the page that's in the window. */
export function seen(view: View, size: Size): Box {
  const left = Math.max(0, -view.x / view.s), top = Math.max(0, -view.y / view.s)
  return { x: left, y: top, w: Math.max(1, Math.min(PAGE.width, (size.w - view.x) / view.s) - left), h: Math.max(1, Math.min(PAGE.height, (size.h - view.y) / view.s) - top) }
}
/** A window that shows all of `box`, whatever shape the window is. */
export function showing(box: Box, size: Size): View {
  const s = Math.min((size.w - EDGE * 2) / box.w, (size.h - EDGE * 2) / box.h)
  return settle({ s, x: size.w / 2 - (box.x + box.w / 2) * s, y: size.h / 2 - (box.y + box.h / 2) * s }, size)
}

/** Somebody's own colour, so their dot and their name are the same one all evening. */
const TINTS = ['#e0313f', '#c98a00', '#2f9e68', '#3f7de0', '#8f62d9', '#d1578f']
export const tintOf = (id: string) => TINTS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length]!
