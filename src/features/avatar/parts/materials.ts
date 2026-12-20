import { CanvasTexture, DataTexture, DoubleSide, MeshToonMaterial, NearestFilter, RedFormat, RepeatWrapping, SRGBColorSpace } from 'three'

import { mix } from '../codec'

/**
 * The one way anything in COVEN is shaded: flat colour, one hard step into
 * shade, a narrow step between. It is the two-tone shading of a printed
 * poster, and using it for every object is what makes a character, a chess
 * piece and the table they stand on belong to one picture.
 *
 * Materials are cached by what they look like and shared. A room of five
 * people is a few dozen materials instead of a few hundred.
 */
const ramp = new DataTexture(new Uint8Array([0, 0, 0, 70, 255, 255, 255, 255]), 8, 1, RedFormat)
ramp.minFilter = NearestFilter
ramp.magFilter = NearestFilter
ramp.needsUpdate = true

const cache = new Map<string, MeshToonMaterial>()

export function toon(colour: string, options: { inside?: boolean } = {}): MeshToonMaterial {
  const key = `${colour}${options.inside ? '|in' : ''}`
  let material = cache.get(key)
  if (!material) {
    material = new MeshToonMaterial({ color: colour, gradientMap: ramp, ...(options.inside ? { side: DoubleSide } : {}) })
    cache.set(key, material)
  }
  return material
}

const luminance = (hex: string) =>
  [1, 3, 5].reduce((sum, at, i) => sum + (parseInt(hex.slice(at, at + 2), 16) / 255) * [0.3, 0.59, 0.11][i]!, 0)

/** The second colour of a pattern: cream on dark cloth, a deep shade on light. */
export const partner = (hex: string) => (luminance(hex) > 0.62 ? mix(hex, '#2f3f92', 0.68) : '#f8f0dd')

export type Pattern = 'stripe' | 'checker' | 'spot'

/** A repeating cloth, drawn rather than loaded. */
export function cloth(pattern: Pattern, colour: string, repeat: [number, number]): MeshToonMaterial {
  const key = `${pattern}|${colour}|${repeat.join()}`
  let material = cache.get(key)
  if (material) return material

  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = colour
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = partner(colour)
    if (pattern === 'stripe') ctx.fillRect(0, 0, size, size * 0.42)
    if (pattern === 'checker') {
      ctx.fillRect(0, 0, size / 2, size / 2)
      ctx.fillRect(size / 2, size / 2, size / 2, size / 2)
    }
    if (pattern === 'spot') {
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) {
        ctx.beginPath()
        ctx.arc(x * size, y * size, size * 0.14, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.repeat.set(...repeat)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  material = new MeshToonMaterial({ map, gradientMap: ramp, side: DoubleSide })
  cache.set(key, material)
  return material
}

export const INK = '#232755'
