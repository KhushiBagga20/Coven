import { useCallback, useEffect, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import type { PerspectiveCamera } from 'three'

import { usePageVisible } from '@/hooks/usePageVisible'
import type { PointerTilt } from '@/hooks/usePointerTilt'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { Folk, Lamp, type EmoteCue } from './Folk'
import type { Avatar } from './options'
import { pawn } from './parts/Clothes'
import { toon } from './parts/materials'
import { turned } from './parts/shapes'

export type CastMember = { id: string; avatar: Avatar; at: [number, number]; turn?: number; seated?: boolean; scale?: number; cue?: EmoteCue | null }

const rookShape = turned([[0, 0], [0.36, 0], [0.38, 0.09], [0.32, 0.15], [0.3, 0.22], [0.21, 0.3], [0.17, 0.7], [0.2, 0.84], [0.29, 0.88], [0.3, 1.0], [0.3, 1.18], [0.24, 1.19], [0.23, 1.08], [0, 1.07]])
const queenShape = turned([[0, 0], [0.36, 0], [0.38, 0.09], [0.32, 0.15], [0.3, 0.22], [0.2, 0.31], [0.13, 0.8], [0.13, 0.96], [0.24, 1.02], [0.14, 1.08], [0.2, 1.28], [0.31, 1.48], [0.2, 1.46], [0.1, 1.52], [0.12, 1.58], [0.07, 1.66], [0, 1.68]])
const SHAPES = { pawn, rook: rookShape, queen: queenShape }

export function Prop({ shape, colour, at, scale = 1, turn = 0 }: { shape: keyof typeof SHAPES; colour: string; at: [number, number, number]; scale?: number; turn?: number }) {
  return <mesh geometry={SHAPES[shape]} material={toon(colour, { inside: true })} position={at} rotation={[0, 0, turn]} scale={scale} castShadow dispose={null} />
}

/** Keeps `width` units across in view, and at least `height`, whatever the box. */
export function Frame({ width, height, eye, aim }: { width: number; height: number; eye: number; aim: number }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const lens = camera as PerspectiveCamera
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const far = Math.max(height / 2 / half, width / 2 / (half * (size.width / size.height)))
    lens.position.set(0, eye, far)
    lens.lookAt(0, aim, 0)
    lens.updateProjectionMatrix()
  }, [camera, size.width, size.height, width, height, eye, aim])
  return null
}

/**
 * A few characters standing somewhere, over whatever is painted behind them.
 *
 * The canvas is transparent and draws only people, props and their shadows, so
 * the place itself can be a flat illustration. Loaded lazily by its callers.
 */
export default function Cast({
  members,
  tilt,
  width = 3,
  height = 2.3,
  eye = 1.5,
  aim = 0.95,
  onPick,
  children,
}: {
  members: CastMember[]
  tilt?: PointerTilt
  width?: number
  height?: number
  eye?: number
  aim?: number
  onPick?: (id: string) => void
  children?: ReactNode
}) {
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const look = useCallback(() => ({ x: tilt?.x.get() ?? 0, y: tilt?.y.get() ?? 0 }), [tilt])
  return (
    <Canvas flat shadows="basic" dpr={[1, 1.75]} camera={{ fov: 24, position: [0, eye, 8] }} gl={{ alpha: true, antialias: true }} frameloop={reduced || !visible ? 'demand' : 'always'} style={{ background: 'transparent' }}>
      <Frame width={width} height={height} eye={eye} aim={aim} />
      <Lamp shadow reach={Math.max(3, width * 0.7)} />
      {members.map((member) => (
        <group key={member.id} position={[member.at[0], 0, member.at[1]]} rotation={[0, member.turn ?? 0, 0]} scale={member.scale ?? 1} onClick={onPick && (() => onPick(member.id))}>
          <Folk avatar={member.avatar} seated={member.seated} cue={member.cue} still={reduced} look={look} />
        </group>
      ))}
      {children}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial color="#1b2050" opacity={0.3} />
      </mesh>
    </Canvas>
  )
}
