import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, Matrix4, MeshToonMaterial, RepeatWrapping, SRGBColorSpace, Vector3, type Group } from 'three'

import { Lamp } from '@/features/avatar/Folk'
import { pawn } from '@/features/avatar/parts/Clothes'
import { toon } from '@/features/avatar/parts/materials'
import { CHECKS_ALONG, HALF_THICK, HALF_WIDTH, ribbon, section } from './math'
import type { MobiusColours } from './palette'

const ALONG = 260
const ROUND = 40

/** The ribbon as a closed skin. Both ends are kept, so the checks can meet. */
function buildStrip() {
  const position = new Float32Array((ALONG + 1) * (ROUND + 1) * 3)
  const uv = new Float32Array((ALONG + 1) * (ROUND + 1) * 2)
  const normal = new Float32Array(position.length)
  const index: number[] = []
  const point = (u: number, v: number) => new Vector3(...ribbon(u, ...section(v)))

  let at = 0
  for (let i = 0; i <= ALONG; i += 1) {
    for (let k = 0; k <= ROUND; k += 1, at += 1) {
      const [u, v] = [i / ALONG, k / ROUND]
      const p = point(u, v)
      p.toArray(position, at * 3)
      /* Measured off the surface itself, so shading is continuous over the join. */
      const along = point(u + 0.0008, v).sub(point(u - 0.0008, v))
      const around = point(u, v + 0.004).sub(point(u, v - 0.004))
      around.cross(along).normalize().toArray(normal, at * 3)
      uv[at * 2] = u * CHECKS_ALONG * 0.5
      uv[at * 2 + 1] = section(v)[0] / HALF_WIDTH / 2 + 0.5
      if (i < ALONG && k < ROUND) {
        const [a, b, c, d] = [at, at + 1, at + ROUND + 1, at + ROUND + 2]
        index.push(a, b, c, b, d, c)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

let strip: BufferGeometry | null = null

function boardTexture(colours: MobiusColours) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = colours.a
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = colours.b
  ctx.fillRect(0, 0, 64, 64)
  ctx.fillRect(64, 64, 64, 64)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.minFilter = LinearFilter
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const LAP = 15

function Strip({ colours, still }: { colours: MobiusColours; still: boolean }) {
  const turn = useRef<Group>(null)
  const walker = useRef<Group>(null)
  const texture = useMemo(() => boardTexture(colours), [colours])
  const material = useMemo(() => new MeshToonMaterial({ map: texture, gradientMap: toon(colours.a).gradientMap }), [texture, colours])
  strip ??= buildStrip()
  const frame = useMemo(() => ({ m: new Matrix4(), x: new Vector3(), y: new Vector3(), z: new Vector3(), p: new Vector3() }), [])

  useFrame(() => {
    const time = still ? 1.3 : performance.now() / 1000
    if (turn.current) {
      turn.current.rotation.y = -time * 0.42
      turn.current.position.y = still ? 0 : Math.sin(time * 1.3) * 0.03
    }
    texture.offset.x = still ? 0 : -time * 0.16

    /*
     * A pawn walking the strip. It only ever goes forward and never crosses an
     * edge, and after one lap it is on "the other side": two laps bring it home.
     */
    const u = (time / LAP) * 2
    const node = walker.current
    if (!node) return
    const { m, x, y, z, p } = frame
    p.set(...ribbon(u, 0, HALF_THICK * 0.95))
    y.set(...ribbon(u, 0, 1)).sub(x.set(...ribbon(u, 0, 0))).normalize()
    z.set(...ribbon(u + 0.002, 0, 0)).sub(x).normalize()
    x.crossVectors(y, z).normalize()
    z.crossVectors(x, y)
    m.makeBasis(x, y, z)
    node.position.copy(p)
    node.quaternion.setFromRotationMatrix(m)
  })

  return (
    <group rotation={[0.62, 0, 0]}>
      <group ref={turn}>
        <mesh geometry={strip} material={material} castShadow receiveShadow dispose={null} />
        <group ref={walker} dispose={null}>
          <mesh geometry={pawn} material={toon(colours.pawn)} scale={0.36} castShadow />
        </group>
      </group>
    </group>
  )
}

export default function MobiusScene({ colours, still = false, onReady }: { colours: MobiusColours; still?: boolean; onReady?: () => void }) {
  return (
    <Canvas
      flat
      shadows="basic"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6.3], fov: 27 }}
      frameloop={still ? 'demand' : 'always'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={() => onReady?.()}
      style={{ background: 'transparent' }}
    >
      <Lamp shadow reach={2} />
      <Strip colours={colours} still={still} />
    </Canvas>
  )
}
