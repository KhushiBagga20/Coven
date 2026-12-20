import { memo } from 'react'
import { BoxGeometry } from 'three'

import { HATS } from '../options'
import { mix } from '../codec'
import { partner, toon } from './materials'
import { ball, bowl, drum, pebble, ring, turned } from './shapes'

const witchBody = turned([[0.275, 0], [0.235, 0.09], [0.165, 0.24], [0.1, 0.36], [0.07, 0.42]])
const witchBrim = turned([[0.2, 0.02], [0.35, 0.0], [0.5, -0.045], [0.515, -0.03], [0.5, -0.015], [0.34, 0.03], [0.2, 0.045]])
const crownBand = turned([[0.262, 0], [0.275, 0.08], [0.3, 0.17], [0.285, 0.17], [0.258, 0.08], [0.245, 0]])
const rookBody = turned([[0.3, 0], [0.305, 0.045], [0.255, 0.07], [0.235, 0.2], [0.255, 0.25], [0.3, 0.27], [0.3, 0.33], [0, 0.33]])
const bucketBody = turned([[0.43, -0.06], [0.42, -0.045], [0.315, 0.06], [0.28, 0.19], [0.22, 0.225], [0, 0.23]])
const mushroomCap = turned([[0.18, -0.02], [0.46, -0.04], [0.48, 0.03], [0.41, 0.17], [0.24, 0.28], [0, 0.31]])
const merlon = new BoxGeometry(1, 1, 1)

/** Everything worn on top, sitting at the crown of the head. */
export const Hat = memo(function Hat({ style, colour, puffy }: { style: number; colour: string; puffy: boolean }) {
  const kind = HATS[style] ?? 'Nothing'
  if (kind === 'Nothing') return null
  const main = toon(colour, { inside: true })
  const trim = toon(partner(colour))
  const deep = toon(mix(colour, '#232755', 0.3), { inside: true })
  const gold = toon('#f0cd62', { inside: true })

  const art = () => {
    switch (kind) {
      case 'Witch hat':
        return (
          <group rotation={[-0.14, 0, 0.08]}>
            <mesh geometry={witchBrim} material={main} castShadow />
            <mesh geometry={witchBody} material={main} castShadow />
            <mesh geometry={ring} material={trim} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} scale={[0.25, 0.25, 0.17]} />
            {/* The tip folds over, the way a much-loved one does. */}
            <mesh geometry={ball} material={main} position={[0.035, 0.45, 0]} rotation={[0, 0, -0.7]} scale={[0.068, 0.11, 0.068]} castShadow />
            <mesh geometry={ball} material={main} position={[0.115, 0.49, 0]} rotation={[0, 0, -1.7]} scale={[0.042, 0.085, 0.042]} />
            <mesh geometry={pebble} material={gold} position={[0.195, 0.465, 0]} scale={0.035} />
          </group>
        )
      case 'Beret':
        return (
          <group rotation={[-0.1, 0, -0.2]} position={[0.03, 0.02, 0]}>
            <mesh geometry={ball} material={main} position={[0.04, 0.06, -0.02]} scale={[0.345, 0.115, 0.33]} castShadow />
            <mesh geometry={ring} material={deep} rotation={[Math.PI / 2, 0, 0]} scale={[0.235, 0.235, 0.14]} />
            <mesh geometry={pebble} material={main} position={[0.04, 0.19, -0.02]} scale={[0.016, 0.04, 0.016]} />
          </group>
        )
      case 'Crown':
        return (
          <group position={[0, 0.02, 0]} rotation={[-0.08, 0, 0.1]}>
            <mesh geometry={crownBand} material={gold} castShadow />
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2
              return (
                <group key={i} rotation={[0, a, 0]}>
                  <mesh geometry={bowl} material={gold} position={[0, 0.15, 0.288]} scale={[0.075, 0.12, 0.026]} castShadow />
                  <mesh geometry={pebble} material={main} position={[0, 0.285, 0.29]} scale={0.036} />
                </group>
              )
            })}
          </group>
        )
      case 'Beanie':
        return (
          <group position={[0, -0.06, -0.01]} rotation={[-0.12, 0, 0]}>
            <mesh geometry={bowl} material={main} scale={[0.35, 0.34, 0.35]} castShadow />
            <mesh geometry={ring} material={trim} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} scale={[0.318, 0.318, 0.34]} />
            <mesh geometry={ball} material={trim} position={[0, 0.37, 0]} scale={0.085} castShadow />
          </group>
        )
      case 'Rook':
        return (
          <group position={[0, 0.0, 0]} rotation={[-0.06, 0.3, 0.07]}>
            <mesh geometry={rookBody} material={main} castShadow />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2
              return <mesh key={i} geometry={merlon} material={main} position={[Math.sin(a) * 0.25, 0.375, Math.cos(a) * 0.25]} rotation={[0, a, 0]} scale={[0.15, 0.1, 0.085]} castShadow />
            })}
          </group>
        )
      case 'Jester':
        return (
          <group position={[0, -0.02, 0]}>
            <mesh geometry={bowl} material={main} scale={[0.345, 0.2, 0.345]} castShadow />
            {([-1, 1] as const).map((side) => (
              <group key={side}>
                <mesh geometry={ball} material={side === 1 ? main : trim} position={[side * 0.2, 0.19, 0]} rotation={[0, 0, -side * 0.75]} scale={[0.14, 0.24, 0.15]} castShadow />
                <mesh geometry={ball} material={side === 1 ? main : trim} position={[side * 0.4, 0.25, 0]} rotation={[0, 0, -side * 1.75]} scale={[0.075, 0.15, 0.085]} castShadow />
                <mesh geometry={pebble} material={gold} position={[side * 0.53, 0.19, 0]} scale={0.052} />
              </group>
            ))}
          </group>
        )
      case 'Bucket hat':
        return (
          <group position={[0, 0.0, 0]} rotation={[-0.1, 0, 0]}>
            <mesh geometry={bucketBody} material={main} castShadow />
            <mesh geometry={ring} material={trim} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.075, 0]} scale={[0.292, 0.292, 0.14]} />
          </group>
        )
      case 'Mushroom':
        return (
          <group position={[0, 0.02, 0]} rotation={[-0.08, 0, -0.08]}>
            <mesh geometry={mushroomCap} material={main} castShadow />
            <mesh geometry={drum} material={toon('#f8f0dd')} position={[0, -0.02, 0]} scale={[0.26, 0.05, 0.26]} />
            {([[0.2, 0.3, 0.4], [1.5, 0.62, 0.33], [2.7, 0.35, 0.4], [4.1, 0.55, 0.34], [5.3, 0.25, 0.42], [0.8, 1.1, 0.2]] as const).map(([a, up, r], i) => (
              <mesh key={i} geometry={pebble} material={toon('#fcf8ec')} position={[Math.sin(a) * r, 0.02 + up * 0.22, Math.cos(a) * r]} rotation={[1.2 - up, a, 0]} scale={[0.058, 0.058, 0.03]} />
            ))}
          </group>
        )
      default:
        return null
    }
  }

  return (
    <group position={[0, puffy ? 0.26 : 0.215, -0.02]} scale={puffy ? 1.14 : 1.06}>
      {art()}
    </group>
  )
})
