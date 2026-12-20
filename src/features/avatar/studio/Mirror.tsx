import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MathUtils, type Group, type PerspectiveCamera } from 'three'

import { usePageVisible } from '@/hooks/usePageVisible'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { printScene } from '@/features/print/shader'
import { Folk, type EmoteCue } from '../Folk'
import type { Avatar } from '../options'

function Scene({ avatar, cue, turn, still, shadow }: { avatar: Avatar; cue: EmoteCue | null; turn: { current: number }; still: boolean; shadow: string }) {
  const { camera, size } = useThree()
  const figure = useRef<Group>(null)
  const ground = useRef<Group>(null)
  useEffect(() => {
    const lens = camera as PerspectiveCamera
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const far = Math.max(2.5 / 2 / half, 1.5 / 2 / (half * (size.width / size.height)))
    lens.position.set(0, 1.5, far)
    lens.lookAt(0, 1.02, 0)
    lens.updateProjectionMatrix()
  }, [camera, size])
  useFrame(({ gl, scene, camera: lens }, delta) => {
    if (!figure.current || !ground.current) return
    figure.current.rotation.y = still ? turn.current : MathUtils.damp(figure.current.rotation.y, turn.current, 9, Math.min(delta, 0.05))
    printScene(gl, scene, lens, ground.current, figure.current, shadow)
  }, 1)
  return (
    <>
      <group ref={ground} />
      <group ref={figure}>
        <Folk avatar={avatar} cue={cue} still={still} />
      </group>
    </>
  )
}

/** The wardrobe's mirror: one figure, large, that you can turn. */
export default function Mirror({ avatar, cue, turn, shadow }: { avatar: Avatar; cue: EmoteCue | null; turn: { current: number }; shadow: string }) {
  const still = usePrefersReducedMotion()
  const visible = usePageVisible()
  return (
    <Canvas flat dpr={[1, 2]} camera={{ fov: 20 }} gl={{ alpha: true, antialias: true }} frameloop={visible ? 'always' : 'demand'} style={{ background: 'transparent', touchAction: 'pan-y' }}>
      <Scene avatar={avatar} cue={cue} turn={turn} still={still} shadow={shadow} />
    </Canvas>
  )
}
