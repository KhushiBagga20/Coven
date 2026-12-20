import { memo } from 'react'
import { SphereGeometry } from 'three'

import { mix } from '../codec'
import { HAIRSTYLES } from '../options'
import { toon } from './materials'
import { ball, HEAD, pebble } from './shapes'

/** The part that fits the skull: a shell, tipped back so it leaves a forehead. */
const cap = new SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56)

/** A lock: where it is, how big, how it is turned. `top` ones go under a hat. */
type Lock = { at: [number, number, number]; size: [number, number, number]; turn?: [number, number, number]; top?: boolean }

const both = (lock: Lock): Lock[] => [
  lock,
  { ...lock, at: [-lock.at[0], lock.at[1], lock.at[2]], turn: lock.turn && [lock.turn[0], -lock.turn[1], -lock.turn[2]] },
]

/** A fringe swept to one side: three overlapping petals. */
const FRINGE: Lock[] = [
  { at: [-0.13, 0.225, 0.2], size: [0.15, 0.075, 0.1], turn: [0.5, -0.3, 0.42] },
  { at: [0.05, 0.25, 0.215], size: [0.16, 0.07, 0.095], turn: [0.5, 0, -0.14] },
  { at: [0.19, 0.205, 0.16], size: [0.11, 0.075, 0.1], turn: [0.4, 0.5, -0.6] },
]

const curl = (count: number, radius: number, size: number): Lock[] =>
  Array.from({ length: count }, (_, i) => {
    /* A golden-angle spiral over the skull, skipping the face. */
    const y = 1 - (i / (count - 1)) * 1.25
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const a = i * 2.39996
    return { at: [Math.cos(a) * r * radius, y * radius * 0.95 + 0.03, Math.sin(a) * r * radius - 0.035] as [number, number, number], size: [size, size, size] as [number, number, number], top: y > 0.72 }
  }).filter((lock) => !(lock.at[2] > 0.1 && lock.at[1] < 0.2))

const STYLES: Record<string, { cap: boolean; locks: Lock[] }> = {
  Bald: { cap: false, locks: [] },
  Crop: { cap: true, locks: [{ at: [0, 0.27, 0.17], size: [0.2, 0.06, 0.11], turn: [0.55, 0, 0] }, ...both({ at: [0.28, 0.06, 0.06], size: [0.05, 0.1, 0.09] })] },
  Bob: {
    cap: true,
    locks: [...FRINGE, { at: [0, -0.08, -0.13], size: [0.335, 0.27, 0.24] }, ...both({ at: [0.275, -0.09, 0.03], size: [0.095, 0.24, 0.15], turn: [0, 0, 0.1] })],
  },
  Curls: { cap: true, locks: curl(44, 0.33, 0.1) },
  'Top bun': { cap: true, locks: [...FRINGE.slice(0, 2), { at: [0, 0.43, -0.06], size: [0.145, 0.13, 0.145], top: true }, { at: [0, 0.34, -0.05], size: [0.1, 0.05, 0.1], top: true }] },
  'Space buns': { cap: true, locks: [...FRINGE, ...both({ at: [0.24, 0.31, -0.05], size: [0.125, 0.125, 0.125], top: true })] },
  Long: {
    cap: true,
    locks: [...FRINGE, { at: [0, -0.22, -0.16], size: [0.33, 0.44, 0.17] }, ...both({ at: [0.27, -0.18, -0.02], size: [0.09, 0.34, 0.13], turn: [0, 0, 0.07] })],
  },
  Swoop: {
    cap: true,
    locks: [
      { at: [0.06, 0.34, 0.15], size: [0.22, 0.11, 0.15], turn: [0.1, 0, 0.3], top: true },
      { at: [-0.12, 0.28, 0.18], size: [0.15, 0.09, 0.12], turn: [0.3, -0.2, 0.55] },
      { at: [0.2, 0.36, 0.06], size: [0.13, 0.1, 0.15], turn: [0, 0, -0.5], top: true },
      ...both({ at: [0.285, 0.04, 0.02], size: [0.045, 0.12, 0.12] }),
    ],
  },
  Cloud: { cap: true, locks: [{ at: [0, 0.14, -0.13], size: [0.44, 0.4, 0.34] }, ...curl(30, 0.4, 0.13)] },
  Braids: {
    cap: true,
    locks: [
      ...FRINGE.slice(0, 2),
      ...[0, 1, 2, 3, 4].flatMap((i) => both({ at: [0.31 + i * 0.012, -0.08 - i * 0.095, 0.02 + i * 0.016], size: [0.068 - i * 0.005, 0.064, 0.068 - i * 0.005] })),
    ],
  },
  Crest: {
    cap: false,
    locks: [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const a = -0.62 + i * 0.42
      return { at: [0, Math.cos(a) * 0.36, -Math.sin(a) * 0.35] as [number, number, number], size: [0.062, 0.15 - Math.abs(i - 2.5) * 0.013, 0.1] as [number, number, number], turn: [-a, 0, 0] as [number, number, number], top: i < 5 }
    }),
  },
}

export const Hair = memo(function Hair({ style, colour, covered }: { style: number; colour: string; covered: boolean }) {
  const look = STYLES[HAIRSTYLES[style] ?? 'Crop'] ?? STYLES.Crop!
  const main = toon(colour, { inside: true })
  const shade = toon(mix(colour, '#232755', 0.16))
  /* Big hair is flattened by a hat, not poked through it. */
  const ceiling = style === 3 || style === 7 || style === 8 ? 0.15 : Infinity
  return (
    <group>
      {look.cap && <mesh geometry={cap} material={main} position={[0, 0.012, -0.014]} rotation={[-0.42, 0, 0]} scale={[HEAD * 1.09, HEAD * 1.1, HEAD * 1.09]} castShadow />}
      {look.locks.map((lock, i) =>
        covered && (lock.top || lock.at[1] > ceiling) && lock.size[0] < 0.4 ? null : (
          <mesh key={i} geometry={lock.size[0] > 0.2 ? ball : pebble} material={i % 3 === 1 ? shade : main} position={lock.at} rotation={lock.turn ?? [0, 0, 0]} scale={lock.size} castShadow={lock.size[0] > 0.12} />
        ),
      )}
    </group>
  )
})
