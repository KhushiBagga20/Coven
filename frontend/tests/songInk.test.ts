import { inkFor, inkFrom, keyOf } from '@/features/music/songInk'

const fill = (...parts: [number, [number, number, number]][]) => parts.flatMap(([count, [r, g, b]]) => Array.from({ length: count }, () => [r, g, b, 255]).flat())
const light = (parts: number[]) => {
  const [r, g, b] = parts.map((v) => ((v / 255 + 0.055) / 1.055) ** 2.4) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('a blue cover with a red corner is blue first, then red', () => {
  const ink = inkFrom(fill([900, [40, 70, 190]], [200, [200, 40, 40]], [400, [10, 10, 10]]))
  expect(ink.hue).toBeGreaterThan(240)
  expect(ink.hue).toBeLessThan(290)
  expect(ink.hue2).toBeLessThan(50)
})

test('a black and white cover stays black and white', () => {
  expect(inkFrom(fill([500, [20, 20, 20]], [500, [200, 200, 200]])).chroma).toBeLessThan(0.03)
  expect(inkFrom([]).chroma).toBeLessThan(0.03)
})

test('a song without a cover keeps the same colour every time', () => {
  expect(inkFor('Yeh Fitoor Mera')).toEqual(inkFor('Yeh Fitoor Mera'))
  expect(inkFor('Yeh Fitoor Mera').hue).not.toBe(inkFor('Despacito').hue)
})

test('whatever the colour, what is written on it can be read', () => {
  const [press, bone] = [light([18, 14, 14]), light([245, 238, 225])]
  for (let hue = 0; hue < 360; hue += 5) {
    for (const chroma of [0.01, 0.06, 0.15, 0.3]) {
      const { colour, dark } = keyOf({ hue, chroma })
      const [a, b] = [light(colour), dark ? press : bone]
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThan(3)
    }
  }
})
