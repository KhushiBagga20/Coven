import { boxOf, LINE_HEIGHT, PAGE, type InkData, type Item, type Paper, type ShapeData, type TextData } from './model'

/** Putting it on a canvas. Everything here is in page units; the caller sets the scale. */
export const PAPER = { light: '#fffaf1', dark: '#1d1817' }
const INK = { light: '#1b1717', dark: '#f5eee1' }
const RULE = { light: 'rgb(27 23 23 / 0.16)', dark: 'rgb(245 238 225 / 0.15)' }

export const colourOf = (c: string, dark: boolean) => (c === 'ink' ? (dark ? INK.dark : INK.light) : c)

const paths = new WeakMap<InkData, { path: Path2D; /** Drawn as a line this wide, or filled in when it isn't one width. */ line: number | null }>()

const radius = (width: number, pressure: number) => (width / 2) * (0.45 + 1.1 * pressure)

/** The stroke, smoothed: a curve through the middles of the points rather than corners at each. */
function strokeOf(data: InkData) {
  const kept = paths.get(data)
  if (kept) return kept
  const { p, w, hl } = data
  const path = new Path2D()
  const n = p.length / 3
  const even = !!hl || p.every((value, i) => i % 3 !== 2 || value === p[2])
  let made: { path: Path2D; line: number | null }
  if (even) {
    path.moveTo(p[0]!, p[1]!)
    if (n < 3) path.lineTo(p[(n - 1) * 3]! + 0.01, p[(n - 1) * 3 + 1]!)
    else {
      for (let i = 1; i < n - 1; i += 1) path.quadraticCurveTo(p[i * 3]!, p[i * 3 + 1]!, (p[i * 3]! + p[i * 3 + 3]!) / 2, (p[i * 3 + 1]! + p[i * 3 + 4]!) / 2)
      path.lineTo(p[n * 3 - 3]!, p[n * 3 - 2]!)
    }
    made = { path, line: hl ? w : radius(w, p[2]!) * 2 }
  } else {
    /* Pressed harder in places: circles along the curve with the gaps filled in. All wound the same way, so overlaps stay solid. */
    let px = p[0]!, py = p[1]!, pr = radius(w, p[2]!)
    const stamp = (x: number, y: number, r: number) => { path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2) }
    const to = (x: number, y: number, r: number) => {
      const d = Math.hypot(x - px, y - py)
      if (d < 0.05) return
      const nx = -(y - py) / d, ny = (x - px) / d
      path.moveTo(px - nx * pr, py - ny * pr); path.lineTo(x - nx * r, y - ny * r); path.lineTo(x + nx * r, y + ny * r); path.lineTo(px + nx * pr, py + ny * pr); path.closePath()
      stamp(x, y, r)
      px = x; py = y; pr = r
    }
    stamp(px, py, pr)
    for (let i = 1; i < n - 1; i += 1) {
      const cx = p[i * 3]!, cy = p[i * 3 + 1]!, r = radius(w, p[i * 3 + 2]!)
      const ex = (cx + p[i * 3 + 3]!) / 2, ey = (cy + p[i * 3 + 4]!) / 2, er = (r + radius(w, p[i * 3 + 5]!)) / 2
      const sx = px, sy = py, sr = pr
      const steps = Math.max(1, Math.min(10, Math.ceil(Math.hypot(ex - sx, ey - sy) / 3)))
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps, u = 1 - t
        to(u * u * sx + 2 * u * t * cx + t * t * ex, u * u * sy + 2 * u * t * cy + t * t * ey, sr + (er - sr) * t)
      }
    }
    to(p[n * 3 - 3]!, p[n * 3 - 2]!, radius(w, p[n * 3 - 1]!))
    made = { path, line: null }
  }
  paths.set(data, made)
  return made
}

function drawInk(ctx: CanvasRenderingContext2D, data: InkData, dark: boolean) {
  const { path, line } = strokeOf(data)
  const colour = colourOf(data.c, dark)
  if (data.hl) {
    ctx.globalAlpha *= dark ? 0.45 : 0.6
    ctx.globalCompositeOperation = dark ? 'screen' : 'multiply'
  }
  if (line === null) { ctx.fillStyle = colour; ctx.fill(path) }
  else { ctx.strokeStyle = colour; ctx.lineWidth = line; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(path) }
}

function drawShape(ctx: CanvasRenderingContext2D, { s, c, w, x1, y1, x2, y2 }: ShapeData, dark: boolean) {
  ctx.strokeStyle = colourOf(c, dark)
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (s === 'box') ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1))
  else if (s === 'oval') ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2)
  else {
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    if (s === 'arrow') {
      const angle = Math.atan2(y2 - y1, x2 - x1)
      const head = Math.min(Math.hypot(x2 - x1, y2 - y1) * 0.6, 14 + w * 2.6)
      for (const turn of [-0.5, 0.5]) { ctx.moveTo(x2, y2); ctx.lineTo(x2 - head * Math.cos(angle + turn), y2 - head * Math.sin(angle + turn)) }
    }
  }
  ctx.stroke()
}

// ─── Words ───────────────────────────────────────────────────────────────────

let family = ''
export const fontOf = (size: number) => {
  family ||= getComputedStyle(document.body).fontFamily || 'sans-serif'
  return `600 ${size}px ${family}`
}
let ruler: CanvasRenderingContext2D | null = null
const wrapped = new WeakMap<TextData, string[]>()

/** The same breaks a text box makes: between words, or inside one that's too long to fit. */
export function linesOf(data: TextData): string[] {
  const kept = wrapped.get(data)
  if (kept) return kept
  ruler ??= document.createElement('canvas').getContext('2d')
  const out: string[] = []
  if (ruler) ruler.font = fontOf(data.size)
  const wide = (text: string) => ruler?.measureText(text.trimEnd()).width ?? text.length * data.size * 0.55
  for (const line of data.t.split('\n')) {
    let row = ''
    for (const word of line.split(/(?<=\s)/)) {
      if (row && wide(row + word) > data.w) { out.push(row.trimEnd()); row = '' }
      if (wide(word) <= data.w) { row += word; continue }
      for (const letter of word) {
        if (row && wide(row + letter) > data.w) { out.push(row); row = '' }
        row += letter
      }
    }
    out.push(row.trimEnd())
  }
  wrapped.set(data, out)
  return out
}
export const lineCount = (data: TextData) => linesOf(data).length

// ─── A page ──────────────────────────────────────────────────────────────────

export type PictureOf = (file: string) => CanvasImageSource | null

export function drawItem(ctx: CanvasRenderingContext2D, item: Item, dark: boolean, picture: PictureOf) {
  ctx.save()
  if (item.kind === 'ink') drawInk(ctx, item.data, dark)
  else if (item.kind === 'shape') drawShape(ctx, item.data, dark)
  else if (item.kind === 'text') {
    ctx.font = fontOf(item.data.size)
    ctx.fillStyle = colourOf(item.data.c, dark)
    ctx.textBaseline = 'alphabetic'
    linesOf(item.data).forEach((line, i) => ctx.fillText(line, item.data.x, item.data.y + item.data.size * (LINE_HEIGHT * i + 0.97)))
  } else {
    const { x, y, w, h, file } = item.data
    const source = picture(file)
    if (source) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(source, x, y, w, h) }
    else { ctx.fillStyle = dark ? RULE.dark : RULE.light; ctx.fillRect(x, y, w, h) }
  }
  ctx.restore()
}

export function drawPaper(ctx: CanvasRenderingContext2D, paper: Paper, dark: boolean, scale = 1) {
  ctx.fillStyle = dark ? PAPER.dark : PAPER.light
  ctx.fillRect(0, 0, PAGE.width, PAGE.height)
  if (paper === 'plain') return
  const step = paper === 'lines' ? 60 : 40
  const colour = dark ? RULE.dark : RULE.light
  /* Hairlines stay hairlines however small the page is drawn. */
  const thin = Math.max(1, 0.8 / scale)
  ctx.beginPath()
  if (paper === 'dots') {
    const r = Math.max(2, 0.8 / scale)
    for (let y = step; y < PAGE.height; y += step) for (let x = step; x < PAGE.width; x += step) ctx.rect(x - r / 2, y - r / 2, r, r)
    ctx.fillStyle = dark ? 'rgb(245 238 225 / 0.34)' : 'rgb(27 23 23 / 0.38)'
    ctx.fill()
    return
  }
  for (let y = paper === 'lines' ? 120 : step; y < PAGE.height; y += step) { ctx.moveTo(0, y); ctx.lineTo(PAGE.width, y) }
  if (paper === 'grid') for (let x = step; x < PAGE.width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, PAGE.height) }
  ctx.strokeStyle = colour
  ctx.lineWidth = thin
  ctx.stroke()
}

/** A whole page: paper, then everything on it from the bottom up. Things hanging off the edge are cut at it. */
export function drawPage(ctx: CanvasRenderingContext2D, { paper, items, dark, picture, scale, hide, only }: {
  paper: Paper
  items: Item[]
  dark: boolean
  picture: PictureOf
  scale?: number
  hide?: ReadonlySet<string>
  /** The part of the page that will be seen; the rest is skipped. */
  only?: { x: number; y: number; w: number; h: number }
}) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, PAGE.width, PAGE.height)
  ctx.clip()
  drawPaper(ctx, paper, dark, scale)
  for (const item of items) {
    if (hide?.has(item.id)) continue
    if (only) {
      const box = boxOf(item, lineCount)
      if (box.x > only.x + only.w || box.y > only.y + only.h || box.x + box.w < only.x || box.y + box.h < only.y) continue
    }
    drawItem(ctx, item, dark, picture)
  }
  ctx.restore()
}
