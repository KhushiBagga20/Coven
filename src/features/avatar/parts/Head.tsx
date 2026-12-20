import { memo, type RefObject } from 'react'
import type { Group } from 'three'

import { mix, paletteOf } from '../codec'
import { ACCESSORIES, EXPRESSIONS, EXTRAS, type Avatar } from '../options'
import { Hair } from './Hair'
import { Hat } from './Hats'
import { INK, toon } from './materials'
import { arch, ball, bowl, drum, faceLine, HEAD, headShape, onFace, pebble, ring, thinRing } from './shapes'

const SHAPES: { p: number; scale: [number, number, number] }[] = [
  { p: 2.25, scale: [1.06, 0.98, 1] },
  { p: 3.1, scale: [0.98, 0.94, 0.94] },
  { p: 2.2, scale: [0.97, 1.08, 0.98] },
  { p: 2.5, scale: [1.14, 0.92, 0.98] },
]

const EYE_YAW = 0.39
const EYE_PITCH = 0.03

function Eye({ side, p, colour, skin, expression }: { side: 1 | -1; p: number; colour: string; skin: string; expression: string }) {
  const yaw = EYE_YAW * side
  const big = expression === 'Surprised' ? 1.16 : 1
  const lid = expression === 'Sleepy' ? 0.62 : expression === 'Grumpy' ? 0.36 : expression === 'Smirk' ? 0.3 : 0
  return (
    <group position={onFace(yaw, EYE_PITCH, p, -0.006)} rotation={[-EYE_PITCH, yaw, 0]} scale={big}>
      <mesh geometry={ball} material={toon('#fffaf0')} scale={[0.073, 0.088, 0.026]} />
      <mesh geometry={ball} material={toon(colour)} position={[-side * 0.008, -0.004, 0.015]} scale={[0.051, 0.062, 0.02]} />
      <mesh geometry={pebble} material={toon(INK)} position={[-side * 0.01, -0.004, 0.026]} scale={[0.032, 0.041, 0.014]} />
      <mesh geometry={pebble} material={toon('#ffffff')} position={[0.012, 0.024, 0.038]} scale={[0.0135, 0.0155, 0.006]} />
      <mesh geometry={arch} material={toon(INK)} position={[0, 0.004 - lid * 0.075, 0.012]} scale={[0.074, 0.088 * (1 - lid * 0.7), 0.06]} />
      {lid > 0 && (
        <mesh geometry={bowl} material={toon(mix(skin, '#7f6fc0', 0.16))} position={[0, 0.006 + (0.62 - lid) * 0.12, 0]} scale={[0.079, 0.092 - (0.62 - lid) * 0.1, 0.044]} />
      )}
    </group>
  )
}

const BROWS: Record<string, { pitch: number; tilt: number; bend: number }> = {
  Happy: { pitch: 0.4, tilt: 0, bend: -0.06 },
  Smirk: { pitch: 0.38, tilt: 0.05, bend: -0.04 },
  Delighted: { pitch: 0.44, tilt: 0, bend: -0.09 },
  Sleepy: { pitch: 0.36, tilt: -0.04, bend: -0.03 },
  Grumpy: { pitch: 0.32, tilt: 0.12, bend: 0 },
  Surprised: { pitch: 0.5, tilt: 0, bend: -0.1 },
}

function Mouth({ p, expression, skin }: { p: number; expression: string; skin: string }) {
  const dark = toon(mix(skin, '#3c1a44', 0.82))
  switch (expression) {
    case 'Delighted':
      return (
        <group position={onFace(0, -0.34, p, -0.012)} rotation={[0.34, 0, 0]}>
          <mesh geometry={bowl} material={toon('#4a2150')} rotation={[Math.PI, 0, 0]} scale={[0.092, 0.085, 0.03]} />
          <mesh geometry={pebble} material={toon('#f2a0b9')} position={[0, -0.055, 0.014]} scale={[0.045, 0.024, 0.016]} />
          <mesh geometry={pebble} material={toon('#fffaf0')} position={[0, -0.008, 0.016]} scale={[0.07, 0.014, 0.014]} />
        </group>
      )
    case 'Surprised':
      return <mesh geometry={ball} material={toon('#4a2150')} position={onFace(0, -0.46, p, -0.008)} rotation={[0.46, 0, 0]} scale={[0.036, 0.046, 0.02]} />
    case 'Smirk':
      return <mesh geometry={faceLine(p, -0.42, 0.24, 0.1, 0.09)} material={dark} />
    case 'Sleepy':
      return <mesh geometry={faceLine(p, -0.42, 0.12, 0.05)} material={dark} />
    case 'Grumpy':
      return <mesh geometry={faceLine(p, -0.45, 0.2, -0.12)} material={dark} />
    default:
      return <mesh geometry={faceLine(p, -0.4, 0.27, 0.2)} material={dark} />
  }
}

function Extra({ kind, p, skin, hair }: { kind: string; p: number; skin: string; hair: string }) {
  const frame = toon(INK)
  switch (kind) {
    case 'Round glasses':
      return (
        <>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} geometry={thinRing} material={frame} position={onFace(EYE_YAW * side, EYE_PITCH, p, 0.028)} rotation={[0, EYE_YAW * side * 0.7, 0]} scale={[0.108, 0.108, 0.12]} />
          ))}
          <mesh geometry={pebble} material={frame} position={onFace(0, EYE_PITCH + 0.06, p, 0.03)} scale={[0.026, 0.011, 0.011]} />
        </>
      )
    case 'Freckles':
      return (
        <>
          {([[0.5, -0.14], [0.6, -0.21], [0.42, -0.23], [0.68, -0.12], [0.1, -0.02], [-0.08, 0.02]] as const).flatMap(([yaw, pitch], i) =>
            (i < 4 ? [1, -1] : [1]).map((side) => (
              <mesh key={`${i}${side}`} geometry={pebble} material={toon(mix(skin, '#8a4a4f', 0.42))} position={onFace(yaw * side, pitch, p, 0.001)} rotation={[0, yaw * side, 0]} scale={[0.0095, 0.0095, 0.004]} />
            )),
          )}
        </>
      )
    case 'Moustache':
      return (
        <>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} geometry={pebble} material={toon(hair)} position={onFace(0.15 * side, -0.26, p, 0.012)} rotation={[0, 0.15 * side, -0.32 * side]} scale={[0.07, 0.029, 0.027]} />
          ))}
        </>
      )
    case 'Star cheek':
      return (
        <group position={onFace(0.66, -0.24, p, 0.004)} rotation={[0.2, 0.66, 0.2]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} geometry={pebble} material={toon('#f8df8b')} position={[Math.sin((i * Math.PI * 2) / 5) * 0.02, Math.cos((i * Math.PI * 2) / 5) * 0.02, 0]} rotation={[0, 0, (-i * Math.PI * 2) / 5]} scale={[0.011, 0.027, 0.007]} />
          ))}
        </group>
      )
    case 'Monocle':
      return (
        <group position={onFace(EYE_YAW, EYE_PITCH, p, 0.03)} rotation={[0, EYE_YAW * 0.7, 0]}>
          <mesh geometry={thinRing} material={toon('#f0cd62')} scale={[0.108, 0.108, 0.16]} />
          <mesh geometry={pebble} material={toon('#f0cd62')} position={[0.075, -0.16, -0.02]} scale={[0.006, 0.09, 0.006]} />
        </group>
      )
    case 'Eyepatch':
      return (
        <>
          <mesh geometry={ball} material={frame} position={onFace(-EYE_YAW, EYE_PITCH - 0.02, p, 0.012)} rotation={[0, -EYE_YAW, 0]} scale={[0.1, 0.1, 0.034]} />
          <mesh geometry={thinRing} material={frame} rotation={[Math.PI / 2 - 0.1, 0.34, 0]} position={[0, 0.075, 0]} scale={[HEAD * 1.04, HEAD * 1.04, 0.1]} />
        </>
      )
    default:
      return null
  }
}

export const Head = memo(function Head({ avatar, eyes }: { avatar: Avatar; eyes: RefObject<Group | null> }) {
  const colours = paletteOf(avatar)
  const shape = SHAPES[avatar.face] ?? SHAPES[0]!
  const { p } = shape
  const expression = EXPRESSIONS[avatar.expression] ?? 'Happy'
  const extra = EXTRAS[avatar.extra] ?? 'Nothing'
  const brow = BROWS[expression] ?? BROWS.Happy!
  const skin = toon(colours.skin)
  const blush = toon(mix(colours.skin, '#e8709a', 0.36))
  const browInk = toon(avatar.hair === 0 ? INK : mix(colours.hair, '#232755', 0.35))

  return (
    <group scale={shape.scale}>
      <mesh geometry={headShape(p)} material={skin} scale={HEAD} castShadow />
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh geometry={pebble} material={skin} position={[side * HEAD * 1.02, -0.02, -0.01]} scale={[0.045, 0.07, 0.05]} />
          <mesh geometry={pebble} material={blush} position={onFace(0.68 * side, -0.22, p, -0.004)} rotation={[0.22, 0.68 * side, 0]} scale={[0.05, 0.034, 0.011]} />
          <mesh geometry={faceLine(p, brow.pitch, 0.15, brow.bend, brow.tilt * side, 0.016, EYE_YAW * side)} material={browInk} />
        </group>
      ))}
      <group ref={eyes}>
        {([-1, 1] as const).map((side) =>
          extra === 'Eyepatch' && side === -1 ? null : <Eye key={side} side={side} p={p} colour={colours.eye} skin={colours.skin} expression={expression} />,
        )}
      </group>
      <mesh geometry={pebble} material={toon(mix(colours.skin, '#d9658a', 0.24))} position={onFace(0, -0.14, p, 0.004)} scale={[0.036, 0.03, 0.034]} />
      <Mouth p={p} expression={expression} skin={colours.skin} />
      <Extra kind={extra} p={p} skin={colours.skin} hair={avatar.hair === 0 ? INK : colours.hair} />
      <Hair style={avatar.hair} colour={colours.hair} covered={avatar.hat !== 0} />
      <Hat style={avatar.hat} colour={colours.hat} puffy={avatar.hair === 8 || avatar.hair === 3} />
      {ACCESSORIES[avatar.accessory] === 'Headphones' && (
        <>
          <mesh geometry={arch} material={toon(INK)} position={[0, 0.02, -0.02]} scale={[HEAD * 1.17, HEAD * 1.24, 0.16]} />
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * HEAD * 1.15, -0.01, -0.02]} rotation={[0, 0, Math.PI / 2]}>
              <mesh geometry={drum} material={toon(colours.accessory)} scale={[0.095, 0.06, 0.095]} />
              <mesh geometry={ring} material={toon(INK)} rotation={[Math.PI / 2, 0, 0]} position={[0, side * 0.03, 0]} scale={[0.078, 0.078, 0.09]} />
            </group>
          ))}
        </>
      )}
    </group>
  )
})
