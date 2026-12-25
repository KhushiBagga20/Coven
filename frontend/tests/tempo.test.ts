import { beatOfWords, tapped, tempoOf, titleParts, type Beat } from '@/features/music/tempo'

const RATE = 11025
/** A kick on every beat and a tick between, under a steady hum. */
const song = (bpm: number, seconds = 24) => {
  const beat = 60 / bpm
  return Float32Array.from({ length: RATE * seconds }, (_, i) => {
    const t = i / RATE
    const kick = Math.exp(-(t % beat) * 22) * Math.sin(2 * Math.PI * 62 * t)
    const tick = Math.exp(-((t + beat / 2) % beat) * 70) * Math.sin(2 * Math.PI * 3100 * t)
    return 0.6 * kick + 0.12 * tick + 0.05 * Math.sin(2 * Math.PI * 330 * t)
  })
}

test.each([78, 90, 104, 128, 140])('it counts a song at %i', (bpm) => {
  expect(tempoOf(song(bpm), RATE)).toBe(bpm)
})

test('silence and scraps have no tempo', () => {
  expect(tempoOf(new Float32Array(RATE * 20), RATE)).toBeNull()
  expect(tempoOf(song(120, 3), RATE)).toBeNull()
})

test('words sung on the beat say where it is, and words sung anywhere don’t', () => {
  const on = Array.from({ length: 20 }, (_, i) => ({ at: 0.3 + i * 4 * 0.5, text: 'la' }))
  expect(beatOfWords(on, 120)).toBeCloseTo(0.3, 3)
  expect(beatOfWords(on.map((line, i) => ({ ...line, at: line.at + (i % 4) * 0.125 })), 120)).toBeNull()
})

test('one tap sets the beat, and tapping alone finds the tempo', () => {
  const known: Beat = { bpm: 90, on: null, taps: [] }
  expect(tapped(known, 10).on).toBe(10)
  let blank: Beat = { bpm: null, on: null, taps: [] }
  for (const at of [5, 5.5, 6.01, 6.49, 7]) blank = tapped(blank, at)
  expect(blank.bpm).toBeGreaterThan(115)
  expect(blank.bpm).toBeLessThan(125)
  expect(blank.on).toBeCloseTo(7, 1)
})

test('tapping again later trues up the speed', () => {
  const first = tapped({ bpm: 90, on: null, taps: [] }, 10)
  expect(tapped(first, 10 + 150 * (60 / 90.1)).bpm).toBeCloseTo(90.1, 2)
})

test('a title loses its brackets', () => {
  expect(titleParts('My Only Vice [From GTAVI: Original Score]')).toEqual({ name: 'My Only Vice', note: 'From GTAVI: Original Score' })
  expect(titleParts('Despacito (Official Video)')).toEqual({ name: 'Despacito', note: null })
  expect(titleParts('Hello')).toEqual({ name: 'Hello', note: null })
})
