import { ALWAYS, NO_BEAT, tapped, tempoOf, titleParts, type Beat } from '@/features/music/tempo'
import { swell } from '@/features/music/usePulse'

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

const sure: Beat = { ...NO_BEAT, bpm: 90, good: ALWAYS }
/** How far the lights are from the song, in seconds, `at` seconds in. */
const slip = (beat: Beat, bpm: number, first: number, at: number) => {
  const next = first + Math.round(((at - first) * bpm) / 60) * (60 / bpm)
  const lit = beat.on! + Math.round(((next - beat.on!) * beat.bpm!) / 60) * (60 / beat.bpm!)
  return Math.abs(lit - next)
}

test('tapping again never changes a speed we know, however clumsy, so it can’t drift', () => {
  let beat = sure
  for (const [bar, late] of [[10, 0.05], [35, -0.06], [60, 0.04], [140, 0.05]] as const) beat = tapped(beat, bar * (60 / 90) * 4 + late)
  expect(beat.bpm).toBe(90)
  expect(slip(beat, 90, 0, 298)).toBeLessThan(0.07)
})

test('tapping a few times in a row evens out the clumsy ones', () => {
  let beat = sure
  for (const [i, late] of [0.05, -0.04, 0.03, -0.05, 0.04, -0.03].entries()) beat = tapped(beat, 20 + i * (60 / 90) + late)
  expect(slip(beat, 90, 20, 290)).toBeLessThan(0.02)
})

test('tapping alone finds the speed, is only trusted near by, and gets better', () => {
  let beat = NO_BEAT
  for (const at of [5, 5.52, 5.99, 6.51, 7.01, 7.49, 8]) beat = tapped(beat, at)
  expect(Math.abs(beat.bpm! - 120)).toBeLessThan(1.5)
  expect(beat.good).toBeLessThan(12)
  expect(slip(beat, 120, 5, 8 + beat.good / 2)).toBeLessThan(0.08)
  const better = tapped(beat, 14.02)
  expect(Math.abs(better.bpm! - 120)).toBeLessThan(0.5)
  expect(better.good).toBeGreaterThan(beat.good)
})

test('the light only ever swells: full on the beat, and never a jump', () => {
  expect(swell(0)).toBe(1)
  const steps = Array.from({ length: 1000 }, (_, i) => Math.abs(swell(((i + 1) % 1000) / 1000) - swell(i / 1000)))
  expect(Math.max(...steps)).toBeLessThan(0.01)
})

test('a title loses its brackets', () => {
  expect(titleParts('My Only Vice [From GTAVI: Original Score]')).toEqual({ name: 'My Only Vice', note: 'From GTAVI: Original Score' })
  expect(titleParts('Despacito (Official Video)')).toEqual({ name: 'Despacito', note: null })
  expect(titleParts('Hello')).toEqual({ name: 'Hello', note: null })
})
