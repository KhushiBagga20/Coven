import { memo } from 'react'
import { BoxGeometry } from 'three'

import { mix } from '../codec'
import { cloth, INK, partner, toon } from './materials'
import { ball, pebble, ring, thinRing, torso, turned } from './shapes'

const bib = turned([[0.207, 0.02], [0.213, 0.12], [0.185, 0.26]], 0)
const coatLong = turned([[0.31, -0.3], [0.275, -0.12], [0.235, 0.04], [0.228, 0.14], [0.2, 0.27], [0.165, 0.39], [0.1, 0.46]], 0.34)
const coatShort = turned([[0.222, -0.02], [0.24, 0.02], [0.228, 0.14], [0.2, 0.27], [0.165, 0.39], [0.1, 0.46]], 0.36)
const cape = turned([[0.4, -0.36], [0.345, -0.12], [0.28, 0.1], [0.225, 0.28], [0.175, 0.4], [0.1, 0.47]], 1.02)
const poncho = turned([[0.39, 0.1], [0.385, 0.115], [0.3, 0.24], [0.2, 0.37], [0.1, 0.455]])
const skirt = turned([[0.31, -0.19], [0.305, -0.175], [0.25, -0.04], [0.205, 0.05], [0.18, 0.08]])
const box = new BoxGeometry(1, 1, 1)

export function topMaterial(kind: string, colour: string, onLimb = false) {
  if (kind === 'Striped jumper') return cloth('stripe', colour, onLimb ? [1, 4] : [1, 5])
  if (kind === 'Checker knit') return cloth('checker', colour, onLimb ? [3, 3] : [8, 4])
  if (kind === 'Spotted shirt') return cloth('spot', colour, onLimb ? [3, 2] : [7, 4])
  if (kind === 'Dungarees') return toon('#f8f0dd')
  return toon(colour)
}

export const Top = memo(function Top({ kind, colour }: { kind: string; colour: string }) {
  return (
    <>
      <mesh geometry={torso} material={topMaterial(kind, colour)} scale={[1, 1, 0.86]} castShadow />
      {kind === 'Roll neck' && <mesh geometry={ring} material={toon(mix(colour, '#232755', 0.12))} position={[0, 0.455, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.1, 0.1, 0.24]} />}
      {kind === 'Hoodie' && (
        <>
          <mesh geometry={ball} material={toon(mix(colour, '#232755', 0.14))} position={[0, 0.4, -0.13]} rotation={[0.5, 0, 0]} scale={[0.19, 0.1, 0.12]} />
          <mesh geometry={ring} material={toon(colour)} position={[0, 0.435, 0.01]} rotation={[Math.PI / 2 + 0.2, 0, 0]} scale={[0.125, 0.12, 0.2]} />
          {([-1, 1] as const).map((s) => <mesh key={s} geometry={pebble} material={toon('#f8f0dd')} position={[s * 0.045, 0.32, 0.142]} scale={[0.009, 0.055, 0.009]} />)}
        </>
      )}
      {kind === 'Dungarees' && (
        <>
          <mesh geometry={bib} material={toon(colour, { inside: true })} scale={[1, 1, 0.87]} castShadow />
          {([-1, 1] as const).map((s) => (
            <group key={s}>
              <mesh geometry={pebble} material={toon(colour)} position={[s * 0.095, 0.325, 0.115]} rotation={[-0.35, 0, s * 0.1]} scale={[0.024, 0.095, 0.02]} />
              <mesh geometry={pebble} material={toon('#f0cd62')} position={[s * 0.092, 0.262, 0.15]} scale={[0.018, 0.018, 0.01]} />
            </group>
          ))}
        </>
      )}
      {kind === 'Spotted shirt' && ([-1, 1] as const).map((s) => (
        <mesh key={s} geometry={pebble} material={toon(partner(colour))} position={[s * 0.055, 0.428, 0.075]} rotation={[0.5, 0, s * 0.7]} scale={[0.06, 0.028, 0.018]} />
      ))}
    </>
  )
})

/** Hips, and a skirt if there is one. Sitting, a skirt gathers up. */
export const Waist = memo(function Waist({ kind, colour, sitting }: { kind: string; colour: string; sitting: boolean }) {
  const material = kind === 'Checkers' ? cloth('checker', colour, [8, 2]) : toon(colour, { inside: true })
  return (
    <>
      <mesh geometry={ball} material={material} position={[0, 0.005, 0]} scale={[0.197, 0.1, 0.168]} castShadow />
      {kind === 'Skirt' && <mesh geometry={skirt} material={material} scale={sitting ? [1.02, 0.5, 1] : [1, 1, 0.92]} castShadow />}
    </>
  )
})

export const Outer = memo(function Outer({ kind, colour }: { kind: string; colour: string }) {
  const main = toon(colour, { inside: true })
  const trim = toon(partner(colour))
  switch (kind) {
    case 'Cape':
      return (
        <>
          <mesh geometry={cape} material={main} castShadow />
          <mesh geometry={ring} material={toon(mix(colour, '#232755', 0.22))} position={[0, 0.44, 0]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[0.125, 0.12, 0.2]} />
          <mesh geometry={pebble} material={toon('#f0cd62')} position={[0, 0.415, 0.135]} scale={[0.03, 0.03, 0.016]} />
        </>
      )
    case 'Long coat':
      return (
        <>
          <mesh geometry={coatLong} material={main} scale={[1, 1, 0.9]} castShadow />
          {([-1, 1] as const).map((s) => (
            <group key={s}>
              <mesh geometry={pebble} material={toon(mix(colour, '#232755', 0.2))} position={[s * 0.085, 0.36, 0.128]} rotation={[-0.3, s * 0.4, s * 0.35]} scale={[0.035, 0.1, 0.016]} />
              <mesh geometry={pebble} material={trim} position={[s * 0.095, 0.12 , 0.186]} scale={[0.016, 0.016, 0.01]} />
            </group>
          ))}
        </>
      )
    case 'Varsity jacket':
      return (
        <>
          <mesh geometry={coatShort} material={main} scale={[1, 1, 0.9]} castShadow />
          <mesh geometry={ring} material={trim} position={[0, 0.432, 0]} rotation={[Math.PI / 2 + 0.16, 0, 0]} scale={[0.118, 0.11, 0.14]} />
          <mesh geometry={ring} material={trim} position={[0, 0.005, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.205, 0.185, 0.15]} />
          <mesh geometry={pebble} material={toon('#f0cd62')} position={[0.115, 0.27, 0.142]} rotation={[0, 0.5, 0]} scale={[0.034, 0.04, 0.012]} />
        </>
      )
    case 'Poncho':
      return (
        <>
          <mesh geometry={poncho} material={cloth('stripe', colour, [1, 4])} castShadow />
          <mesh geometry={ring} material={toon(partner(colour))} position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.105, 0.105, 0.2]} />
        </>
      )
    default:
      return null
  }
})

/** Sleeves the outerwear adds, if it has any. */
export const outerSleeve = (kind: string, colour: string) =>
  kind === 'Long coat' ? toon(colour) : kind === 'Varsity jacket' ? toon(partner(colour)) : null

export const Accessory = memo(function Accessory({ kind, colour }: { kind: string; colour: string }) {
  const main = toon(colour)
  switch (kind) {
    case 'Scarf':
      return (
        <>
          <mesh geometry={ring} material={main} position={[0, 0.435, 0.005]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.135, 0.3]} castShadow />
          <mesh geometry={pebble} material={main} position={[0.085, 0.285, 0.185]} rotation={[-0.16, 0, 0.1]} scale={[0.042, 0.15, 0.022]} castShadow />
          <mesh geometry={pebble} material={toon(partner(colour))} position={[0.098, 0.165, 0.203]} rotation={[-0.1, 0, 0.1]} scale={[0.036, 0.022, 0.02]} />
        </>
      )
    case 'Medal':
      return (
        <>
          {([-1, 1] as const).map((s) => <mesh key={s} geometry={pebble} material={main} position={[s * 0.05, 0.35, 0.145]} rotation={[-0.35, 0, -s * 0.45]} scale={[0.017, 0.105, 0.01]} />)}
          <mesh geometry={ball} material={toon('#f0cd62')} position={[0, 0.235, 0.192]} scale={[0.056, 0.056, 0.02]} />
          <mesh geometry={pebble} material={toon('#fcf8ec')} position={[0, 0.235, 0.208]} scale={[0.026, 0.026, 0.01]} />
        </>
      )
    case 'Satchel':
      return (
        <>
          <group rotation={[0, Math.PI / 2, 0]}>
            <mesh geometry={thinRing} material={toon(mix(colour, '#232755', 0.3))} position={[0, 0.2, 0]} rotation={[0.62, 0, 0]} scale={[0.212, 0.3, 0.2]} />
          </group>
          <mesh geometry={box} material={main} position={[0.235, -0.03, 0.04]} rotation={[0, 0.2, 0.08]} scale={[0.075, 0.15, 0.19]} castShadow />
          <mesh geometry={pebble} material={toon('#f0cd62')} position={[0.278, -0.03, 0.05]} scale={[0.01, 0.02, 0.02]} />
        </>
      )
    case 'Lucky die':
      return (
        <>
          <mesh geometry={thinRing} material={toon(INK)} position={[0, 0.375, 0.035]} rotation={[Math.PI / 2 - 0.62, 0, 0]} scale={[0.12, 0.15, 0.08]} />
          <group position={[0, 0.225, 0.205]} rotation={[0.4, 0.6, 0.2]}>
            <mesh geometry={box} material={main} scale={0.085} castShadow />
            {([[0, 0, 0.5], [0.5, 0.25, 0.25], [0.5, -0.25, -0.25], [0.25, 0.5, 0.25], [0, 0.5, 0], [-0.25, 0.5, -0.25]] as const).map(([x, y, z], i) => (
              <mesh key={i} geometry={pebble} material={toon(partner(colour))} position={[x * 0.085, y * 0.085, z * 0.085]} scale={0.0095} />
            ))}
          </group>
        </>
      )
    case 'Pocket pawn':
      return (
        <group position={[-0.21, 0.42, 0.03]} rotation={[0, 0.2, 0.06]}>
          <mesh geometry={pawn} material={main} scale={0.24} castShadow />
          {([-1, 1] as const).map((s) => <mesh key={s} geometry={pebble} material={toon(partner(colour))} position={[s * 0.017, 0.158, 0.046]} scale={[0.008, 0.011, 0.005]} />)}
        </group>
      )
    default:
      return null
  }
})

/** A pawn, one unit tall-ish. Used as a pet here and as furniture in the rooms. */
export const pawn = turned([[0, 0], [0.34, 0], [0.36, 0.08], [0.3, 0.15], [0.2, 0.22], [0.12, 0.42], [0.13, 0.46], [0.2, 0.5], [0.12, 0.53], [0.19, 0.6], [0.21, 0.69], [0.16, 0.79], [0, 0.84]])
