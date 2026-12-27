import { useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as Press, type RefObject } from 'react'

import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import type { LivePiece, WhiteboardLink } from './link'
import { around, caught, fitScale, LINE_HEIGHT, PAGE, seen, settle, shifted, showing, tidyPoint, tintOf, topAt, rubs, zoomed, type Box, type Item, type Paper, type Point, type ShapeKind, type Shift, type TextData, type View } from './model'
import { colourOf, drawItem, drawPage, fontOf, lineCount, type PictureOf } from './paint'

export type Tool = 'pen' | 'marker' | 'rubber' | 'shape' | 'text' | 'select' | 'pointer'
export type Hand = { tool: Tool; colour: string; width: number; shape: ShapeKind }
export type SurfaceHandle = {
  zoom: (by: number) => void
  fit: () => void
  /** The part of the page on screen now. */
  seen: () => Box
  /** Show at least this part of the page. */
  show: (box: Box) => void
  /** Finish the words being typed. Says whether any were. */
  finish: () => boolean
}

type Gesture = { id: number; touch: boolean } & (
  | { kind: 'draw'; piece: LivePiece; sent: number; sentAt: number; joined: boolean }
  | { kind: 'rub'; last: Point; joined: boolean }
  | { kind: 'loop'; loop: Point[] }
  | { kind: 'move' | 'size'; from: Point; items: Item[]; box: Box; shift: Shift; moved: boolean; fresh: boolean }
  | { kind: 'pan'; x: number; y: number }
  | { kind: 'point' }
)
type Writing = { id: string; data: TextData; was: Item | null }

const DRAWS: Tool[] = ['pen', 'marker', 'rubber', 'shape']
const RUBBER = 11
const HANDLE = 8
/** A stroke longer than this carries on as another one, joined to it. */
const LONGEST = 9000

const asItem = ({ id, kind, c, w, hl, s, p }: LivePiece): Item =>
  kind === 'shape'
    ? { id, z: 0, kind, data: { s: s ?? 'line', c, w, x1: p[0]!, y1: p[1]!, x2: p[2]!, y2: p[3]! } }
    : { id, z: 0, kind, data: hl ? { c, w, hl, p } : { c, w, p } }
const NOWHERE: Shift = { k: 1, from: { x: 0, y: 0 }, dx: 0, dy: 0 }

/**
 * The page, and your hands on it.
 *
 * Two canvases: what's finished is on the lower one and only repainted when
 * it changes; whatever's moving is on the upper one, which is repainted
 * freely. One finger or the mouse uses the tool, two fingers or the wheel move
 * the page. Once a stylus has been used, a finger only moves the page, so
 * a resting hand never leaves a mark.
 */
export function Surface({ link, pageId, paper, dark, hand, picture, selected, setSelected, handle, leading, target, onMoved, onZoom, onPicked, onFiles }: {
  link: WhiteboardLink
  pageId: string
  paper: Paper
  dark: boolean
  hand: Hand
  picture: PictureOf
  selected: ReadonlySet<string>
  setSelected: (ids: ReadonlySet<string>) => void
  handle: RefObject<SurfaceHandle | null>
  /** Send where we're looking to everyone else. */
  leading: boolean
  /** What whoever we're following is looking at. */
  target: RefObject<{ pageId: string; view: Box } | null>
  /** You moved the page yourself. */
  onMoved: () => void
  onZoom: (times: number) => void
  /** Something was picked up with the text tool or written, so its colour can be shown. */
  onPicked: (item: Item) => void
  onFiles: (files: File[], at: Point) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const under = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const size = useRef({ w: 0, h: 0 })
  const view = useRef<View>({ s: 1, x: 0, y: 0 })
  const heading = useRef<View | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const fingers = useRef(new Map<number, Point>())
  const pinch = useRef<{ apart: number; mid: Point } | null>(null)
  const stylus = useRef(false)
  const space = useRef(false)
  const hover = useRef<Point | null>(null)
  const trail = useRef<(Point & { at: number })[]>([])
  const cursorAt = useRef(0)
  const dirty = useRef({ under: true, over: true })
  const frame = useRef(0)
  const viewSent = useRef({ at: 0, timer: 0 })
  /** What's in the text box, kept here because the box is gone by the time a closing page asks. */
  const typed = useRef('')
  const lastTap = useRef({ at: 0, id: '' })
  const [writing, setWriting] = useState<Writing | null>(null)
  const still = usePrefersReducedMotion()
  const now = useRef({ link, pageId, paper, dark, hand, picture, selected, leading, writing, still })
  now.current = { link, pageId, paper, dark, hand, picture, selected, leading, writing, still }

  const toPage = (at: Point): Point => ({ x: (at.x - view.current.x) / view.current.s, y: (at.y - view.current.y) / view.current.s })
  const items = () => now.current.link.items(now.current.pageId) ?? []
  const chosen = () => items().filter((item) => now.current.selected.has(item.id))

  // ─── Painting ──────────────────────────────────────────────────────────────

  const paint = useCallback(() => {
    frame.current = 0
    const { link: board, pageId: page, dark: night, picture: pictures, selected: ids, writing: words, hand: held } = now.current
    const time = Date.now()
    if (heading.current) {
      const goal = heading.current, at = view.current
      const step = (a: number, b: number) => a + (b - a) * 0.22
      const next = { s: step(at.s, goal.s), x: step(at.x, goal.x), y: step(at.y, goal.y) }
      const there = Math.abs(goal.x - next.x) + Math.abs(goal.y - next.y) < 0.6 && Math.abs(goal.s / next.s - 1) < 0.002
      view.current = there || now.current.still ? goal : next
      if (there || now.current.still) heading.current = null
      onZoom(view.current.s / fitScale(size.current))
      dirty.current.under = dirty.current.over = true
    }
    const { s, x, y } = view.current
    const { w, h } = size.current
    const g = gesture.current
    const moving = g && (g.kind === 'move' || g.kind === 'size') && g.moved ? g : null
    const lower = under.current?.getContext('2d')
    const upper = over.current?.getContext('2d')
    if (!lower || !upper || !w || !h) return
    const ratio = under.current!.width / w

    if (dirty.current.under) {
      dirty.current.under = false
      lower.setTransform(ratio, 0, 0, ratio, 0, 0)
      lower.clearRect(0, 0, w, h)
      lower.setTransform(ratio * s, 0, 0, ratio * s, ratio * x, ratio * y)
      const hide = new Set(moving ? ids : [])
      if (words?.was) hide.add(words.id)
      drawPage(lower, { paper: now.current.paper, items: board.items(page) ?? [], dark: night, picture: pictures, scale: s, hide, only: seen(view.current, size.current) })
    }

    dirty.current.over = false
    upper.setTransform(ratio, 0, 0, ratio, 0, 0)
    upper.clearRect(0, 0, w, h)
    upper.save()
    upper.setTransform(ratio * s, 0, 0, ratio * s, ratio * x, ratio * y)
    upper.beginPath()
    upper.rect(0, 0, PAGE.width, PAGE.height)
    upper.clip()
    let marker = false
    for (const [from, one] of board.live) {
      if (time - one.at > 12_000) { board.live.delete(from); continue }
      if (one.pageId !== page) continue
      drawItem(upper, asItem(one.piece), night, pictures)
      marker ||= !!one.piece.hl
    }
    if (g?.kind === 'draw') { drawItem(upper, asItem(g.piece), night, pictures); marker ||= !!g.piece.hl }
    if (moving) {
      const { k, from, dx, dy } = moving.shift
      upper.save()
      upper.translate(from.x + dx, from.y + dy)
      upper.scale(k, k)
      upper.translate(-from.x, -from.y)
      for (const item of moving.items) drawItem(upper, item, night, pictures)
      upper.restore()
    }
    upper.restore()
    /* A marker darkens what's under it, and has to do that while it's still being drawn. */
    const blend = marker ? (night ? 'screen' : 'multiply') : 'normal'
    if (over.current!.style.mixBlendMode !== blend) over.current!.style.mixBlendMode = blend

    /* The rest is furniture, drawn at the size of the screen rather than of the page. */
    const X = (at: Point) => at.x * s + x, Y = (at: Point) => at.y * s + y
    const accent = '#e0313f'
    if (ids.size && !words) {
      const area = moving ? grown(moving.box, moving.shift) : around(board.items(page)?.filter((item) => ids.has(item.id)) ?? [], lineCount)
      if (area) {
        const left = X(area) - 5, top = Y(area) - 5, wide = area.w * s + 10, tall = area.h * s + 10
        upper.strokeStyle = accent
        upper.lineWidth = 1.5
        upper.setLineDash([5, 4])
        upper.strokeRect(left, top, wide, tall)
        upper.setLineDash([])
        upper.beginPath()
        upper.arc(left + wide, top + tall, HANDLE, 0, Math.PI * 2)
        upper.fillStyle = accent
        upper.fill()
        upper.strokeStyle = '#fff'
        upper.lineWidth = 2
        upper.stroke()
      }
    }
    if (g?.kind === 'loop' && g.loop.length > 1) {
      upper.beginPath()
      g.loop.forEach((at, i) => (i ? upper.lineTo(X(at), Y(at)) : upper.moveTo(X(at), Y(at))))
      upper.strokeStyle = accent
      upper.lineWidth = 1.5
      upper.setLineDash([5, 4])
      upper.stroke()
      upper.setLineDash([])
    }
    let again = !!heading.current
    const beam = (spots: { x: number; y: number; at: number }[], at: Point) => {
      const fresh = spots.filter((spot) => time - spot.at < 700)
      upper.lineCap = 'round'
      for (let i = 1; i < fresh.length; i += 1) {
        upper.globalAlpha = 0.75 * (1 - (time - fresh[i]!.at) / 700)
        upper.strokeStyle = '#ff2b3a'
        upper.lineWidth = 5
        upper.beginPath()
        upper.moveTo(X(fresh[i - 1]!), Y(fresh[i - 1]!))
        upper.lineTo(X(fresh[i]!), Y(fresh[i]!))
        upper.stroke()
      }
      upper.globalAlpha = 0.3
      upper.fillStyle = '#ff2b3a'
      upper.beginPath(); upper.arc(X(at), Y(at), 13, 0, Math.PI * 2); upper.fill()
      upper.globalAlpha = 1
      upper.beginPath(); upper.arc(X(at), Y(at), 6, 0, Math.PI * 2); upper.fill()
      if (fresh.length > 1) again = true
    }
    upper.font = fontOf(13)
    for (const person of board.meta.people) {
      if (person.key === board.meta.me) continue
      const drawing = board.live.get(person.key)
      const cursor = board.cursors.get(person.key)
      const spot = drawing?.pageId === page
        ? { x: drawing.piece.p.at(drawing.piece.kind === 'ink' ? -3 : -2)!, y: drawing.piece.p.at(drawing.piece.kind === 'ink' ? -2 : -1)! }
        : cursor?.pageId === page ? cursor : null
      if (!spot) continue
      const tint = tintOf(person.userId)
      if (!drawing && cursor?.point) beam(cursor.trail, cursor)
      else { upper.fillStyle = tint; upper.strokeStyle = '#fff'; upper.lineWidth = 2; upper.beginPath(); upper.arc(X(spot), Y(spot), 5, 0, Math.PI * 2); upper.fill(); upper.stroke() }
      const name = person.name.length > 16 ? `${person.name.slice(0, 15)}…` : person.name
      const wide = upper.measureText(name).width + 14
      const left = Math.max(4, Math.min(w - wide - 4, X(spot) + 12)), top = Math.max(4, Math.min(h - 26, Y(spot) + 10))
      upper.fillStyle = tint
      upper.beginPath(); upper.roundRect(left, top, wide, 22, 7); upper.fill()
      upper.fillStyle = '#fff'
      upper.fillText(name, left + 7, top + 15.5)
    }
    if (hover.current && held.tool === 'pointer') beam(trail.current, hover.current)
    if (hover.current && held.tool === 'rubber') {
      upper.strokeStyle = night ? '#f5eee1' : '#1b1717'
      upper.lineWidth = 1.5
      upper.beginPath(); upper.arc(X(hover.current), Y(hover.current), RUBBER, 0, Math.PI * 2); upper.stroke()
    }
    if (again) { dirty.current.over = true; frame.current = requestAnimationFrame(paint) }
  }, [onZoom])

  const refresh = useCallback((all = false) => {
    dirty.current.over = true
    if (all) dirty.current.under = true
    if (!frame.current) frame.current = requestAnimationFrame(paint)
  }, [paint])
  useEffect(() => () => { cancelAnimationFrame(frame.current); frame.current = 0 }, [])

  useEffect(() => link.onInk(() => refresh(true)), [link, refresh])
  useEffect(() => refresh(true), [refresh, paper, dark, selected, writing, hand, picture])
  /* The first page can be painted before the typeface has arrived. */
  useEffect(() => { void document.fonts?.ready.then(() => refresh(true)) }, [refresh])

  // ─── Where the page is ─────────────────────────────────────────────────────

  const announce = useCallback(() => {
    if (!now.current.leading) return
    const send = () => { viewSent.current = { at: Date.now(), timer: 0 }; now.current.link.sendView(now.current.pageId, seen(view.current, size.current)) }
    if (viewSent.current.timer) return
    const left = viewSent.current.at + 90 - Date.now()
    if (left <= 0) send()
    else viewSent.current.timer = window.setTimeout(send, left)
  }, [])
  useEffect(() => () => window.clearTimeout(viewSent.current.timer), [])

  const move = useCallback((next: View, mine: boolean) => {
    heading.current = null
    view.current = next
    onZoom(next.s / fitScale(size.current))
    refresh(true)
    if (box.current) placeWords(box.current, now.current.writing, next)
    if (mine) { onMoved(); announce() }
  }, [announce, onMoved, onZoom, refresh])

  useEffect(() => {
    const element = wrap.current
    if (!element) return
    const measure = () => {
      const before = size.current
      const next = { w: element.clientWidth, h: element.clientHeight }
      if (!next.w || !next.h) return
      const ratio = Math.min(2.5, window.devicePixelRatio || 1)
      for (const canvas of [under.current, over.current]) if (canvas) { canvas.width = Math.round(next.w * ratio); canvas.height = Math.round(next.h * ratio) }
      const whole = !before.w || view.current.s <= fitScale(before) * 1.01
      size.current = next
      const followed = target.current?.pageId === now.current.pageId ? target.current.view : null
      const middle = before.w ? { x: (before.w / 2 - view.current.x) / view.current.s, y: (before.h / 2 - view.current.y) / view.current.s } : null
      move(followed ? showing(followed, next)
        : whole || !middle ? settle({ s: 0, x: 0, y: 0 }, next)
          : settle({ s: view.current.s, x: next.w / 2 - middle.x * view.current.s, y: next.h / 2 - middle.y * view.current.s }, next), false)
      announce()
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(element)
    return () => watcher.disconnect()
  }, [announce, move, target])

  /* A new page starts whole, or wherever the person we're following is on it. */
  useEffect(() => {
    gesture.current = null
    trail.current = []
    link.load(pageId)
    link.turn(pageId)
    if (size.current.w) move(target.current?.pageId === pageId ? showing(target.current.view, size.current) : settle({ s: 0, x: 0, y: 0 }, size.current), false)
    announce()
  }, [announce, link, move, pageId, target])
  useEffect(() => { if (leading) announce() }, [announce, leading])

  // ─── Words ─────────────────────────────────────────────────────────────────

  const finish = useCallback(() => {
    const { writing: words, link: board, pageId: page } = now.current
    if (!words) return false
    now.current.writing = null
    setWriting(null)
    const t = typed.current.trimEnd()
    const was = words.was && board.item(page, words.id)
    if (!t.trim()) { if (was) board.change(page, [was], []); return true }
    if (was && was.kind === 'text' && was.data.t === t && was.data.c === words.data.c && was.data.size === words.data.size) return true
    board.change(page, was ? [was] : [], [{ id: words.id, z: was?.z ?? board.above(page), kind: 'text', data: { ...words.data, t } }])
    return true
  }, [])
  const finishRef = useRef(finish)
  /* Leaving the page or the board keeps what was typed. */
  useEffect(() => () => void finishRef.current(), [pageId])

  const write = (at: Point, over_: Item | null) => {
    const { hand: held } = now.current
    typed.current = over_?.kind === 'text' ? over_.data.t : ''
    if (over_?.kind === 'text') { onPicked(over_); return setWriting({ id: over_.id, data: over_.data, was: over_ }) }
    const x = Math.max(8, Math.min(PAGE.width - 120, at.x))
    setWriting({ id: crypto.randomUUID(), was: null, data: { c: held.colour, t: '', size: held.width, x, y: Math.max(0, at.y - held.width * 0.6), w: Math.min(900, PAGE.width - x - 8) } })
  }
  /* Changing the colour or the size while typing changes what you're typing. */
  useEffect(() => {
    if (hand.tool !== 'text') return void finish()
    /* And you go on typing: the button you pressed took the keyboard. */
    box.current?.focus({ preventScroll: true })
    setWriting((words) => (words && (words.data.c !== hand.colour || words.data.size !== hand.width) ? { ...words, data: { ...words.data, c: hand.colour, size: hand.width } } : words))
  }, [finish, hand.colour, hand.tool, hand.width])
  useEffect(() => {
    if (box.current && writing) placeWords(box.current, writing, view.current)
  }, [writing])
  const writingId = writing?.id
  useEffect(() => {
    const element = box.current
    if (!writingId || !element) return
    element.focus({ preventScroll: true })
    element.setSelectionRange(element.value.length, element.value.length)
  }, [writingId])

  // ─── Hands ─────────────────────────────────────────────────────────────────

  const locate = (event: { clientX: number; clientY: number }): Point => {
    const rect = wrap.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  /** Throw away what's under way, as if it had never been started. */
  const abandon = () => {
    const g = gesture.current
    if (g?.kind === 'draw' && g.sentAt) link.sendLive(pageId, { ...g.piece, p: [] })
    gesture.current = null
    refresh(true)
  }

  const pull = (g: Extract<Gesture, { kind: 'draw' }>, at: Point, event: { pointerType: string; pressure: number; shiftKey: boolean }, last = false) => {
    const { p } = g.piece
    if (g.piece.kind === 'shape') {
      let { x, y } = at
      if (event.shiftKey) {
        const dx = x - p[0]!, dy = y - p[1]!
        if (g.piece.s === 'box' || g.piece.s === 'oval') { const d = Math.max(Math.abs(dx), Math.abs(dy)); x = p[0]! + d * (Math.sign(dx) || 1); y = p[1]! + d * (Math.sign(dy) || 1) }
        else { const angle = (Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI) / 12, d = Math.hypot(dx, dy); x = p[0]! + d * Math.cos(angle); y = p[1]! + d * Math.sin(angle) }
      }
      g.piece = { ...g.piece, p: [p[0]!, p[1]!, ...tidyPoint(x, y, 0).slice(0, 2)] }
      return
    }
    const px = p.at(-3)!, py = p.at(-2)!, pp = p.at(-1)!
    /* Trails the hand very slightly, which takes the shake out of it. */
    const ease = last ? 1 : 0.62
    const x = px + (at.x - px) * ease, y = py + (at.y - py) * ease
    if (Math.hypot(x - px, y - py) * view.current.s < (last ? 0.3 : 0.9)) return
    p.push(...tidyPoint(x, y, event.pointerType === 'pen' ? pp + (Math.max(0.08, event.pressure) - pp) * 0.5 : 0.5))
  }
  const sendPiece = (g: Extract<Gesture, { kind: 'draw' }>) => {
    if (Date.now() - g.sentAt < 50) return
    const shape = g.piece.kind === 'shape'
    if (!shape && g.sent >= g.piece.p.length) return
    link.sendLive(pageId, shape ? g.piece : { ...g.piece, p: g.piece.p.slice(g.sent, g.sent + 1500) })
    g.sent = Math.min(g.piece.p.length, g.sent + 1500)
    g.sentAt = Date.now()
  }
  const keepPiece = (g: Extract<Gesture, { kind: 'draw' }>) => {
    const { p, kind } = g.piece
    if (kind === 'shape' && Math.hypot(p[2]! - p[0]!, p[3]! - p[1]!) * view.current.s < 4) { if (g.sentAt) link.sendLive(pageId, { ...g.piece, p: [] }); return }
    link.change(pageId, [], [{ ...asItem(g.piece), z: link.above(pageId) }], g.joined)
  }
  const rubAlong = (g: Extract<Gesture, { kind: 'rub' }>, to: Point) => {
    const gone = items().filter((item) => rubs(item, g.last, to, RUBBER / view.current.s, lineCount))
    g.last = to
    if (!gone.length) return
    link.change(pageId, gone, [], g.joined)
    g.joined = true
  }

  const down = (event: Press<HTMLCanvasElement>) => {
    if (event.button > 2) return
    const at = locate(event)
    const touch = event.pointerType === 'touch'
    if (event.pointerType === 'pen') stylus.current = true
    if (touch) {
      fingers.current.set(event.pointerId, at)
      if (fingers.current.size === 2) {
        if (gesture.current?.touch) abandon()
        const [a, b] = [...fingers.current.values()] as [Point, Point]
        pinch.current = { apart: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
      }
      if (fingers.current.size > 1) return
    }
    if (gesture.current) return
    /* A press outside the words only puts them down; it doesn't start anything else. */
    if (now.current.writing) { event.preventDefault(); return finish() }
    event.currentTarget.setPointerCapture(event.pointerId)
    const p = toPage(at)
    const common = { id: event.pointerId, touch }
    const held = now.current.hand
    /* A stylus turned over, or with its button held, rubs out whatever tool is chosen. */
    const flipped = event.pointerType === 'pen' && (event.buttons & 32 || event.buttons & 2)
    const tool: Tool = flipped ? 'rubber' : held.tool
    const off = p.x < 0 || p.y < 0 || p.x > PAGE.width || p.y > PAGE.height
    if ((!flipped && event.button > 0) || space.current || (touch && stylus.current && DRAWS.includes(tool)) || (off && (DRAWS.includes(tool) || tool === 'text'))) {
      gesture.current = { ...common, kind: 'pan', x: at.x, y: at.y }
      return
    }
    if (!link.items(pageId)) return
    hover.current = p
    if (DRAWS.includes(tool)) heading.current = null
    if (tool === 'pen' || tool === 'marker') {
      gesture.current = { ...common, kind: 'draw', joined: false, sent: 0, sentAt: 0, piece: { id: crypto.randomUUID(), kind: 'ink', c: held.colour, w: held.width, ...(tool === 'marker' ? { hl: 1 as const } : {}), p: tidyPoint(p.x, p.y, event.pointerType === 'pen' ? Math.max(0.08, event.pressure) : 0.5) } }
    } else if (tool === 'shape') {
      const [x, y] = tidyPoint(p.x, p.y, 0) as [number, number, number]
      gesture.current = { ...common, kind: 'draw', joined: false, sent: 0, sentAt: 0, piece: { id: crypto.randomUUID(), kind: 'shape', s: held.shape, c: held.colour, w: held.width, p: [x, y, x, y] } }
    } else if (tool === 'rubber') {
      const g: Gesture = { ...common, kind: 'rub', last: p, joined: false }
      gesture.current = g
      rubAlong(g, p)
    } else if (tool === 'pointer') {
      gesture.current = { ...common, kind: 'point' }
      trail.current = []
    } else if (tool === 'select') {
      const reach = (touch ? 14 : 7) / view.current.s
      const have = chosen()
      const area = around(have, lineCount)
      const spare = (touch ? 22 : 14) / view.current.s
      if (area && Math.hypot(p.x - (area.x + area.w + 5 / view.current.s), p.y - (area.y + area.h + 5 / view.current.s)) < spare) {
        gesture.current = { ...common, kind: 'size', from: p, items: have, box: area, shift: NOWHERE, moved: false, fresh: false }
      } else if (area && p.x > area.x - reach && p.x < area.x + area.w + reach && p.y > area.y - reach && p.y < area.y + area.h + reach) {
        gesture.current = { ...common, kind: 'move', from: p, items: have, box: area, shift: NOWHERE, moved: false, fresh: false }
      } else {
        const top = topAt(items(), p, reach, lineCount)
        if (top) {
          setSelected(new Set([top.id]))
          gesture.current = { ...common, kind: 'move', from: p, items: [top], box: around([top], lineCount)!, shift: NOWHERE, moved: false, fresh: true }
        } else {
          if (have.length) setSelected(new Set())
          gesture.current = { ...common, kind: 'loop', loop: [p] }
        }
      }
    }
    refresh()
  }

  const drag = (event: Press<HTMLCanvasElement>) => {
    const at = locate(event)
    if (fingers.current.has(event.pointerId)) {
      fingers.current.set(event.pointerId, at)
      if (pinch.current && fingers.current.size >= 2) {
        const [a, b] = [...fingers.current.values()] as [Point, Point]
        const apart = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        const slid = { ...view.current, x: view.current.x + mid.x - pinch.current.mid.x, y: view.current.y + mid.y - pinch.current.mid.y }
        move(zoomed(slid, apart / Math.max(1, pinch.current.apart), mid, size.current), true)
        pinch.current = { apart, mid }
        return
      }
    }
    const p = toPage(at)
    const g = gesture.current
    const tool = now.current.hand.tool
    if (!event.isPrimary && !g) return
    hover.current = p
    if (tool === 'pointer') trail.current = [...trail.current.filter((spot) => Date.now() - spot.at < 700), { ...p, at: Date.now() }]
    if (g?.kind !== 'draw' && Date.now() - cursorAt.current > 60) { cursorAt.current = Date.now(); link.sendCursor(pageId, p, tool === 'pointer') }
    if (!g || g.id !== event.pointerId) return refresh()

    switch (g.kind) {
      case 'pan':
        move(settle({ ...view.current, x: view.current.x + at.x - g.x, y: view.current.y + at.y - g.y }, size.current), true)
        g.x = at.x; g.y = at.y
        return
      case 'draw': {
        const steps = event.nativeEvent.getCoalescedEvents?.() ?? []
        for (const one of steps.length ? steps : [event.nativeEvent]) pull(g, toPage(locate(one)), one)
        if (g.piece.kind === 'ink' && g.piece.p.length > LONGEST) {
          const end = g.piece.p.slice(-3)
          keepPiece(g)
          gesture.current = { ...g, joined: true, sent: 0, sentAt: 0, piece: { ...g.piece, id: crypto.randomUUID(), p: end } }
        } else sendPiece(g)
        break
      }
      case 'rub': rubAlong(g, p); break
      case 'loop': g.loop.push(p); break
      case 'move':
        if (!g.moved && Math.hypot(p.x - g.from.x, p.y - g.from.y) * view.current.s < 4) return
        g.shift = { ...NOWHERE, dx: p.x - g.from.x, dy: p.y - g.from.y }
        if (!g.moved) { g.moved = true; return refresh(true) }
        break
      case 'size': {
        const from = { x: g.box.x, y: g.box.y }
        const long = Math.hypot(g.box.w, g.box.h) || 1
        const k = Math.max(0.08, Math.min(12, ((p.x - from.x) * g.box.w + (p.y - from.y) * g.box.h) / (long * long)))
        g.shift = { k, from, dx: 0, dy: 0 }
        if (!g.moved) { g.moved = true; return refresh(true) }
        break
      }
    }
    refresh()
  }

  const up = (event: Press<HTMLCanvasElement>, cancelled = false) => {
    fingers.current.delete(event.pointerId)
    if (fingers.current.size < 2) pinch.current = null
    if (event.pointerType === 'touch') { hover.current = null; if (now.current.hand.tool === 'pointer') link.sendCursor(pageId, null, false) }
    const g = gesture.current
    if (!g || g.id !== event.pointerId) return refresh()
    if (cancelled && g.kind !== 'rub' && g.kind !== 'pan') return abandon()
    gesture.current = null
    const p = toPage(locate(event))
    if (g.kind === 'draw') { pull(g, p, event, true); keepPiece(g) }
    else if (g.kind === 'loop') setSelected(new Set(caught(items(), g.loop, lineCount).map((item) => item.id)))
    else if (g.kind === 'move' || g.kind === 'size') {
      if (g.moved) {
        /* As they are now, in case somebody else changed one while you were holding it. */
        const before = g.items.flatMap((item) => link.item(pageId, item.id) ?? [])
        link.change(pageId, before, before.map((item) => shifted(item, g.shift)))
      } else if (g.kind === 'move') {
        const top = topAt(items(), p, 7 / view.current.s, lineCount)
        const twice = top && lastTap.current.id === top.id && Date.now() - lastTap.current.at < 400
        lastTap.current = { at: Date.now(), id: top?.id ?? '' }
        if (twice && top.kind === 'text') { setSelected(new Set()); write(p, top) }
        else if (!g.fresh) setSelected(new Set(top ? [top.id] : []))
      }
    } else if (g.kind === 'point') trail.current = []
    refresh(true)
  }

  /* The text tool works on a click, so that the box it opens keeps the keyboard. */
  const pressed = useRef<Point | null>(null)
  const click = (event: React.MouseEvent) => {
    const start = pressed.current
    pressed.current = null
    if (now.current.hand.tool !== 'text' || now.current.writing || !start) return
    const at = locate(event)
    const p = toPage(at)
    if (Math.hypot(at.x - start.x, at.y - start.y) > 8 || p.x < 0 || p.y < 0 || p.x > PAGE.width || p.y > PAGE.height || !link.items(pageId)) return
    const top = topAt(items().filter((item) => item.kind === 'text'), p, 0, lineCount)
    write(p, top)
  }

  useEffect(() => {
    const element = wrap.current
    if (!element) return
    /* By hand, because React's own wheel listener isn't allowed to stop the browser zooming. */
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 18 : 1
      if (event.ctrlKey || event.metaKey) move(zoomed(view.current, Math.exp(-event.deltaY * unit * (Math.abs(event.deltaY) < 40 ? 0.01 : 0.002)), locate(event), size.current), true)
      else {
        const sideways = event.shiftKey && !event.deltaX
        move(settle({ ...view.current, x: view.current.x - (sideways ? event.deltaY : event.deltaX) * unit, y: view.current.y - (sideways ? 0 : event.deltaY) * unit }, size.current), true)
      }
    }
    const key = (event: KeyboardEvent) => {
      const { target: on } = event
      if (event.code !== 'Space' || (on instanceof HTMLElement && on.closest('input, textarea, button, [role="menu"]'))) return
      space.current = event.type === 'keydown'
      if (space.current) event.preventDefault()
    }
    const blur = () => { space.current = false }
    element.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', blur)
    return () => {
      element.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', blur)
    }
  }, [move])

  useImperativeHandle(handle, () => ({
    zoom: (by) => move(zoomed(view.current, by, { x: size.current.w / 2, y: size.current.h / 2 }, size.current), true),
    fit: () => move(settle({ s: 0, x: 0, y: 0 }, size.current), true),
    seen: () => seen(view.current, size.current),
    show: (area) => {
      if (!size.current.w) return
      heading.current = showing(area, size.current)
      refresh(true)
    },
    finish,
  }), [finish, move, refresh])

  return (
    <div
      ref={wrap}
      data-lenis-prevent
      className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        onFiles([...event.dataTransfer.files], toPage(locate(event)))
      }}
    >
      <canvas ref={under} aria-hidden className="absolute inset-0 size-full" />
      <canvas
        ref={over}
        tabIndex={0}
        role="img"
        aria-label={hand.tool === 'text' ? 'The page. Press Enter to write in the middle of it.' : 'The page'}
        className={cn('absolute inset-0 size-full touch-none -outline-offset-2', hand.tool === 'text' ? 'cursor-text' : hand.tool === 'select' ? 'cursor-default' : hand.tool === 'rubber' || hand.tool === 'pointer' ? 'cursor-none' : 'cursor-crosshair')}
        onPointerDown={(event) => { pressed.current = now.current.writing ? null : locate(event); down(event) }}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={(event) => up(event, true)}
        onPointerLeave={() => { if (!gesture.current) { hover.current = null; link.sendCursor(pageId, null, false); refresh() } }}
        onClick={click}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || hand.tool !== 'text' || writing) return
          event.preventDefault()
          const area = seen(view.current, size.current)
          write({ x: area.x + area.w * 0.2, y: area.y + area.h * 0.4 }, null)
        }}
      />
      {writing && (
        <textarea
          key={writing.id}
          ref={box}
          rows={1}
          defaultValue={writing.data.t}
          aria-label="Words on the page"
          maxLength={4000}
          onInput={(event) => { typed.current = event.currentTarget.value; placeWords(event.currentTarget, writing, view.current) }}
          onBlur={(event) => {
            /* Choosing a colour or a size isn't finishing. */
            if (!(event.relatedTarget instanceof Element && event.relatedTarget.closest('[data-hand]'))) finish()
          }}
          onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish() } }}
          className="absolute resize-none overflow-hidden rounded-[2px] bg-transparent font-semibold outline-2 outline-offset-4 outline-dashed"
          style={{ color: colourOf(writing.data.c, dark), outlineColor: '#e0313f', lineHeight: LINE_HEIGHT }}
        />
      )}
    </div>
  )
}

function grown(box: Box, { k, from, dx, dy }: Shift): Box {
  return { x: from.x + (box.x - from.x) * k + dx, y: from.y + (box.y - from.y) * k + dy, w: box.w * k, h: box.h * k }
}

/** The text box, exactly over where its words will be on the page. */
function placeWords(element: HTMLTextAreaElement, writing: Writing | null, { s, x, y }: View) {
  if (!writing) return
  const { style } = element
  style.left = `${writing.data.x * s + x}px`
  style.top = `${writing.data.y * s + y}px`
  style.width = `${writing.data.w * s}px`
  style.fontSize = `${writing.data.size * s}px`
  style.height = 'auto'
  style.height = `${element.scrollHeight}px`
}
