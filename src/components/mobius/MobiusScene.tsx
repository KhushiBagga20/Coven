import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, LatheGeometry, Matrix4, Vector2, Vector3, type Group } from 'three'

import { PRESS } from '@/features/deck/inks'
import { CHECKS_ALONG, HALF_THICK, HALF_WIDTH, ribbon, section } from './math'
import type { MobiusColours } from './palette'
import { ink } from './shader'

const ALONG = 300
const ROUND = 44

/** A pawn, turned on a lathe. Points are [radius, height]. */
const pawn = (() => {
  const profile = [[0, 0], [0.34, 0], [0.36, 0.08], [0.3, 0.15], [0.2, 0.22], [0.12, 0.42], [0.13, 0.46], [0.2, 0.5], [0.12, 0.53], [0.19, 0.6], [0.21, 0.69], [0.16, 0.79], [0, 0.84]]
  const curve = new CatmullRomCurve3(profile.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal')
  return new LatheGeometry(curve.getPoints(78).map((p) => new Vector2(Math.max(0.0001, p.x), p.y)), 48)
})()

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
      point(u, v).toArray(position, at * 3)
      /* Measured off the surface itself, so shading is continuous over the join. */
      const along = point(u + 0.0008, v).sub(point(u - 0.0008, v))
      const around = point(u, v + 0.004).sub(point(u, v - 0.004))
      around.cross(along).normalize().toArray(normal, at * 3)
      uv[at * 2] = u * CHECKS_ALONG
      /* Half a check out, so the line between the two rows runs down the middle. */
      uv[at * 2 + 1] = section(v)[0] / HALF_WIDTH + 0.5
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
const LAP = 18

function Strip({ colours, still }: { colours: MobiusColours; still: boolean }) {
  const turn = useRef<Group>(null)
  const walker = useRef<Group>(null)
  const material = useMemo(() => {
    const own = ink(colours.a, { second: colours.b, shade: colours.aShade, pattern: 'check', contour: 2, line: PRESS, edge: 0.02 }).clone()
    own.uniforms.uShift!.value = [0, 0]
    return own
  }, [colours])
  strip ??= buildStrip()
  const frame = useMemo(() => ({ m: new Matrix4(), x: new Vector3(), y: new Vector3(), z: new Vector3(), p: new Vector3() }), [])

  useFrame(() => {
    const time = still ? 1.3 : performance.now() / 1000
    if (turn.current) turn.current.rotation.y = -time * 0.36
    material.uniforms.uShift!.value[0] = still ? 0 : -time * 0.28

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
      <group ref={turn} dispose={null}>
        <mesh geometry={strip} material={material} />
        <group ref={walker}>
          <mesh geometry={pawn} material={ink(colours.pawn, { contour: 1.6 })} scale={0.36} />
        </group>
      </group>
    </group>
  )
}

export default function MobiusScene({ colours, still = false, onReady }: { colours: MobiusColours; still?: boolean; onReady?: () => void }) {
  return (
    <Canvas flat dpr={[1, 2]} camera={{ position: [0, 0, 6.3], fov: 27 }} frameloop={still ? 'demand' : 'always'} gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }} onCreated={() => onReady?.()} style={{ background: 'transparent' }}>
      <Strip colours={colours} still={still} />
    </Canvas>
  )
}
