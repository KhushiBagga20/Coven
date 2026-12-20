import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'

import { usePageVisible } from '@/hooks/usePageVisible'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { Frame, Prop } from '../Cast'
import { Folk, Lamp, type EmoteCue } from '../Folk'
import type { Avatar } from '../options'
import { toon } from '../parts/materials'
import { drum } from '../parts/shapes'

function Turntable({ avatar, cue, turn, still }: { avatar: Avatar; cue: EmoteCue | null; turn: { current: number }; still: boolean }) {
  const group = useRef<Group>(null)
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y = still ? turn.current : MathUtils.damp(group.current.rotation.y, turn.current, 9, delta)
  })
  return (
    <group ref={group}>
      <group position={[0, 0.2, 0]}>
        <Folk avatar={avatar} cue={cue} still={still} />
      </group>
      <group dispose={null}>
        <mesh geometry={drum} material={toon('#f8df8b')} position={[0, 0.1, 0]} scale={[0.82, 0.2, 0.82]} receiveShadow castShadow />
        <mesh geometry={drum} material={toon('#4257b8')} position={[0, 0.07, 0]} scale={[0.845, 0.06, 0.845]} />
      </group>
    </group>
  )
}

/** The wardrobe's mirror: one figure, large, on a counter you can turn. */
export default function Mirror({ avatar, cue, turn }: { avatar: Avatar; cue: EmoteCue | null; turn: { current: number } }) {
  const still = usePrefersReducedMotion()
  const visible = usePageVisible()
  return (
    <Canvas flat shadows="basic" dpr={[1, 2]} camera={{ fov: 22 }} gl={{ alpha: true, antialias: true }} frameloop={visible ? 'always' : 'demand'} style={{ background: 'transparent', touchAction: 'pan-y' }}>
      <Frame width={2.1} height={2.75} eye={1.5} aim={1.12} />
      <Lamp shadow reach={3} />
      <Turntable avatar={avatar} cue={cue} turn={turn} still={still} />
      <Prop shape="rook" colour="#68b9b3" at={[-1.15, 0, -1.1]} scale={0.95} />
      <Prop shape="pawn" colour="#6b4187" at={[1.2, 0, -0.8]} scale={0.85} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial color="#1b2050" opacity={0.26} />
      </mesh>
    </Canvas>
  )
}
