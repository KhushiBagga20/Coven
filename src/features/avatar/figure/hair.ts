import { SphereGeometry, type Group, type ShaderMaterial } from 'three'

import { HAIRSTYLES } from '../options'
import { ball, SKULL } from './forms'
import { put, type Triple } from './put'

/** Close to the skull, tipped back to leave a forehead. */
const cap = new SphereGeometry(1, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.55)

/** A lock of hair. `top` ones are hidden under a hat. */
type Lock = { at: Triple; size: Triple; turn?: Triple; top?: boolean }
const pair = (lock: Lock): Lock[] => [lock, { ...lock, at: [-lock.at[0], lock.at[1], lock.at[2]], turn: lock.turn && [lock.turn[0], -lock.turn[1], -lock.turn[2]] }]

const PARTED: Lock[] = [
  { at: [-0.15, 0.2, 0.185], size: [0.15, 0.085, 0.1], turn: [0.45, -0.35, 0.62] },
  { at: [0.1, 0.235, 0.2], size: [0.17, 0.075, 0.09], turn: [0.45, 0.2, -0.36] },
]
const curls = (count: number, radius: number, size: number, floor: number): Lock[] =>
  Array.from({ length: count }, (_, i): Lock => {
    const y = 1 - (i / (count - 1)) * (1 - floor)
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const a = i * 2.39996
    return { at: [Math.cos(a) * r * radius, y * radius * 0.96 + 0.04, Math.sin(a) * r * radius - 0.04], size: [size, size, size], top: y > 0.5 }
  }).filter(({ at }) => !(at[2] > 0.08 && at[1] < 0.19))

const STYLES: Record<string, { cap: boolean; locks: Lock[] }> = {
  Bald: { cap: false, locks: [] },
  Crop: { cap: true, locks: [] },
  Bob: { cap: true, locks: [...PARTED, { at: [0, -0.06, -0.12], size: [0.36, 0.3, 0.26] }, ...pair({ at: [0.29, -0.08, 0.03], size: [0.1, 0.27, 0.17], turn: [0, 0, 0.06] })] },
  Curls: { cap: true, locks: curls(64, 0.345, 0.095, -0.28) },
  'Top bun': { cap: true, locks: [{ at: [0, 0.42, -0.08], size: [0.17, 0.155, 0.17], top: true }, { at: [0, 0.325, -0.06], size: [0.12, 0.05, 0.12], top: true }] },
  'Space buns': { cap: true, locks: pair({ at: [0.25, 0.31, -0.06], size: [0.14, 0.14, 0.14], top: true }) },
  Long: { cap: true, locks: [...PARTED, { at: [0, -0.26, -0.17], size: [0.35, 0.56, 0.18] }, ...pair({ at: [0.28, -0.2, -0.02], size: [0.095, 0.42, 0.14], turn: [0, 0, 0.05] })] },
  Swoop: { cap: true, locks: [{ at: [0.04, 0.33, 0.12], size: [0.25, 0.12, 0.19], turn: [0.1, 0, 0.2], top: true }, { at: [-0.16, 0.25, 0.16], size: [0.14, 0.1, 0.13], turn: [0.2, -0.3, 0.6], top: true }] },
  Halo: { cap: true, locks: [{ at: [0, 0.14, -0.12], size: [0.5, 0.47, 0.38] }] },
  Braids: {
    cap: true,
    locks: [
      ...pair({ at: [0.3, -0.02, -0.06], size: [0.085, 0.1, 0.1] }),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => pair({ at: [0.33 + i * 0.008, -0.14 - i * 0.105, -0.03 + i * 0.012], size: [0.068 - i * 0.005, 0.074, 0.068 - i * 0.005] })),
    ],
  },
  Mohawk: {
    cap: false,
    locks: Array.from({ length: 9 }, (_, i): Lock => {
      const a = -0.75 + i * 0.34
      return { at: [0, Math.cos(a) * 0.36, -Math.sin(a) * 0.36], size: [0.05, 0.14, 0.095], turn: [-a, 0, 0], top: i < 7 }
    }),
  },
}

export function addHair(head: Group, style: number, material: ShaderMaterial, covered: boolean) {
  const name = HAIRSTYLES[style] ?? 'Crop'
  const look = STYLES[name] ?? STYLES.Crop!
  if (look.cap) put(head, cap, material, [0, 0.015, -0.016], [-0.4, 0, 0], [SKULL * 1.08, SKULL * 1.09, SKULL * 1.09])
  /* Volume flattens under a hat instead of coming through it. */
  const squash = covered && name === 'Halo'
  for (const lock of look.locks) {
    if (covered && (lock.top || (lock.at[1] > 0.16 && !squash))) continue
    put(head, ball, material, squash ? [0, -0.02, -0.1] : lock.at, lock.turn, squash ? [0.46, 0.32, 0.34] : lock.size)
  }
}
