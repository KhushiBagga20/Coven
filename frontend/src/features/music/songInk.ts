import { useEffect, useState, type CSSProperties } from 'react'

/**
 * A song's own colours, read off its cover.
 *
 * Two of them: the one there's most of, and the strongest that's clearly
 * something else. How light they come out is ours to decide, not the cover's,
 * so a button is always readable whatever anybody plays.
 */
export type Ink = { hue: number; chroma: number; hue2: number; chroma2: number }

type Lab = [number, number, number]
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function toLab(r: number, g: number, b: number): Lab {
  const [lr, lg, lb] = [linear(r / 255), linear(g / 255), linear(b / 255)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

/** Lightness, strength and hue, as the 0 to 255 numbers a canvas takes. */
export function rgb(lightness: number, chroma: number, hue: number): [number, number, number] {
  const [a, b] = [chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)]
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const channel = (v: number) => Math.round(255 * Math.min(1, Math.max(0, gamma(Math.max(0, v)))))
  return [channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)]
}

const BINS = 24
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

/** The colours in a picture's pixels (red, green, blue, alpha, over and over). */
export function inkFrom(pixels: ArrayLike<number>): Ink {
  const bins = Array.from({ length: BINS }, () => ({ weight: 0, a: 0, b: 0 }))
  let all = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [l, a, b] = toLab(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!)
    all += 1
    const chroma = Math.hypot(a, b)
    if (l < 0.16 || l > 0.96 || chroma < 0.035) continue
    const bin = bins[Math.floor((((Math.atan2(b, a) * 180) / Math.PI + 360) % 360) / (360 / BINS)) % BINS]!
    /* Strong colours count for more than a lot of nearly grey. */
    const weight = chroma * chroma
    bin.weight += weight
    bin.a += a * weight
    bin.b += b * weight
  }
  const colours = bins.filter((bin) => bin.weight > 0).map((bin) => {
    const [a, b] = [bin.a / bin.weight, bin.b / bin.weight]
    return { weight: bin.weight, chroma: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }
  }).sort((one, two) => two.weight - one.weight)
  const first = colours[0]
  /* A black and white cover stays black and white. */
  if (!first || first.weight / Math.max(1, all) < 0.0002) return { hue: 70, chroma: 0.015, hue2: 70, chroma2: 0.015 }
  const second = colours.find((one) => apart(one.hue, first.hue) > 45 && one.weight > first.weight * 0.06)
  return { hue: first.hue, chroma: first.chroma, hue2: second?.hue ?? (first.hue + 38) % 360, chroma2: second?.chroma ?? first.chroma * 0.8 }
}

/** An uploaded song has no cover, so its name picks a colour, and it's the same one every time. */
export function inkFor(title: string): Ink {
  let sum = 7
  for (const letter of title) sum = (sum * 31 + letter.codePointAt(0)!) >>> 0
  const hue = sum % 360
  return { hue, chroma: 0.17, hue2: (hue + 60) % 360, chroma2: 0.14 }
}

/** Yellows and greens go muddy when they're dark, so those stay light and take dark writing. */
const bright = (hue: number, chroma: number) => chroma < 0.04 || (hue > 62 && hue < 215)

/** The song's red: what the main button, the timeline and the lit squares are drawn in. */
export function keyOf({ hue, chroma }: Pick<Ink, 'hue' | 'chroma'>) {
  const pale = bright(hue, chroma)
  const strength = chroma < 0.04 ? chroma : Math.min(pale ? 0.17 : 0.21, Math.max(0.11, chroma * 1.15))
  return { colour: rgb(chroma < 0.04 ? 0.88 : pale ? 0.8 : 0.56, strength, hue), dark: pale }
}

export function inkStyle(ink: Ink | null): CSSProperties | undefined {
  if (!ink) return undefined
  const { colour, dark } = keyOf(ink)
  const css = (parts: number[]) => `rgb(${parts.join(' ')})`
  const chip = `%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='19' fill='%23f5eee1'/%3E%3Cg transform='translate(9.2 9.4) scale(.9)'%3E%3Cpath d='M12 1 20.8 12 12 23 3.2 12Z' fill='${css(dark ? rgb(0.45, Math.min(0.1, ink.chroma), ink.hue) : colour)}'/%3E%3C/g%3E%3C/svg%3E`
  return {
    '--tint': css(colour),
    '--tint-2': css(keyOf({ hue: ink.hue2, chroma: ink.chroma2 }).colour),
    '--tint-room': css(rgb(0.34, Math.min(0.12, ink.chroma), ink.hue)),
    '--tint-room-2': css(rgb(0.3, Math.min(0.11, ink.chroma2), ink.hue2)),
    '--on-main': dark ? 'var(--color-press)' : 'var(--color-bone)',
    '--tint-chip': `url("data:image/svg+xml,${chip}")`,
  } as CSSProperties
}

const known = new Map<string, Ink>()
const SIDE = 44

function read(url: string): Promise<Ink | null> {
  return new Promise((resolve) => {
    const image = new Image()
    /* Without this the picture can be shown but not looked at. */
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = SIDE
        const paint = canvas.getContext('2d', { willReadFrequently: true })!
        /* The middle square: YouTube's thumbnails have black bars around the cover. */
        const side = Math.min(image.naturalWidth, image.naturalHeight) * (url.includes('ytimg.com') ? 0.74 : 1)
        paint.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, SIDE, SIDE)
        resolve(inkFrom(paint.getImageData(0, 0, SIDE, SIDE).data))
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = url
  })
}

/** The song's colours. The last song's stay until the new ones are known, so it changes once and not twice. */
export function useSongInk(track: { title: string; artwork: string | null } | null): Ink | null {
  const [ink, setInk] = useState<Ink | null>(() => (track ? (track.artwork ? known.get(track.artwork) ?? null : inkFor(track.title)) : null))
  const [title, artwork] = [track?.title ?? null, track?.artwork ?? null]
  useEffect(() => {
    if (title === null) return setInk(null)
    if (!artwork) return setInk(inkFor(title))
    const have = known.get(artwork)
    if (have) return setInk(have)
    let live = true
    void read(artwork).then((found) => {
      const next = found ?? inkFor(title)
      known.set(artwork, next)
      if (live) setInk(next)
    })
    return () => { live = false }
  }, [title, artwork])
  return ink
}
