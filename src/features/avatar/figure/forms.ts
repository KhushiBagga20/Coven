import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Matrix4,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type ShaderMaterial,
} from 'three'

/** Shared shapes. Built once, worn by everybody. */
export const ball = new SphereGeometry(1, 36, 26)
export const bead = new SphereGeometry(1, 18, 14)
export const dome = new SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2)
export const drum = new CylinderGeometry(1, 1, 1, 96)
export const ring = new TorusGeometry(1, 0.2, 14, 48)
export const wire = new TorusGeometry(1, 0.085, 10, 48)

/** A profile turned on a lathe. Points are [radius, height]; `open` leaves a gap at the front. */
export function turned(points: [number, number][], open = 0, segments = 48): LatheGeometry {
  const curve = new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal')
  const smooth = curve.getPoints(points.length * 6).map((p) => new Vector2(Math.max(0.0001, p.x), p.y))
  return new LatheGeometry(smooth, segments, open, Math.PI * 2 - open * 2)
}

/**
 * An arm or a leg in one piece.
 *
 * A tube with a bone above the joint and one below, and a soft handover between
 * them, so it bends like a limb. Sleeves and trousers are wider tubes hung on
 * the same two bones; they cannot come apart from what is inside them.
 */
export type Profile = [number, number][]

export function tube(profile: Profile, joint: number, give: number): BufferGeometry {
  const around = 20
  const length = profile.at(-1)![0]
  const along = 34
  const radius = (at: number) => {
    for (let i = 1; i < profile.length; i += 1) {
      const [y0, r0] = profile[i - 1]!
      const [y1, r1] = profile[i]!
      if (at <= y1) {
        const t = (at - y0) / (y1 - y0 || 1)
        return r0 + (r1 - r0) * t * t * (3 - 2 * t)
      }
    }
    return profile.at(-1)![1]
  }
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const skinIndex: number[] = []
  const skinWeight: number[] = []
  const index: number[] = []
  const rings = along + 5
  for (let i = 0; i <= rings; i += 1) {
    /* The last few rings close the end in a soft cap. */
    const cap = Math.max(0, i - along) / 5
    const y = Math.min(1, i / along) * length
    const r = radius(y) * Math.cos((cap * Math.PI) / 2)
    const drop = y + Math.sin((cap * Math.PI) / 2) * radius(length) * 0.35
    const slope = (radius(Math.min(length, y + 0.004)) - radius(Math.max(0, y - 0.004))) / 0.008
    const below = Math.min(1, Math.max(0, (y - (joint - give)) / (give * 2)))
    const weight = below * below * (3 - 2 * below)
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * Math.PI * 2
      position.push(Math.sin(a) * r, -drop, Math.cos(a) * r)
      const n = new Vector3(Math.sin(a) * (1 - cap), slope - cap * 2, Math.cos(a) * (1 - cap)).normalize()
      normal.push(n.x, n.y, n.z)
      uv.push(k / around, drop / length)
      skinIndex.push(0, 1, 0, 0)
      skinWeight.push(1 - weight, weight, 0, 0)
      if (i < rings && k < around) {
        const a0 = i * (around + 1) + k
        index.push(a0, a0 + around + 1, a0 + 1, a0 + 1, a0 + around + 1, a0 + around + 2)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(skinIndex), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(skinWeight), 4))
  geometry.setIndex(index)
  return geometry
}

export class Limb {
  readonly root = new Group()
  readonly upper = new Bone()
  readonly lower = new Bone()
  private readonly skeleton: Skeleton

  constructor(joint: number) {
    this.lower.position.y = -joint
    this.upper.add(this.lower)
    this.root.add(this.upper)
    this.skeleton = new Skeleton([this.upper, this.lower], [new Matrix4(), new Matrix4().makeTranslation(0, joint, 0)])
  }

  wear(geometry: BufferGeometry, material: ShaderMaterial) {
    const mesh = new SkinnedMesh(geometry, material)
    mesh.frustumCulled = false
    mesh.bind(this.skeleton, new Matrix4())
    this.root.add(mesh)
    return mesh
  }

  dispose() {
    this.skeleton.dispose()
  }
}

/* ── the head ─────────────────────────────────────────────────────────────── */

/** Half a head, in the units hair and hats are drawn in. */
export const SKULL = 0.32

export type HeadShape = { jaw: number; chin: number; wide: number }
export const HEAD_SHAPES: HeadShape[] = [
  { jaw: 0.36, chin: 1.12, wide: 1 },
  { jaw: 0.17, chin: 1.08, wide: 1 },
  { jaw: 0.38, chin: 1.3, wide: 0.95 },
  { jaw: 0.22, chin: 1.0, wide: 1.08 },
]

function moulded([x, y, z]: [number, number, number], { jaw, chin, wide }: HeadShape): [number, number, number] {
  const t = Math.min(1, Math.max(0, (0.18 - y) / 1.15))
  const s = t * t * (3 - 2 * t)
  return [x * wide * (1 - jaw * s), y < 0 ? y * chin : y, z * (1 - 0.1 * s) + (y < -0.2 ? 0.04 * s : 0)]
}

const heads = new Map<HeadShape, BufferGeometry>()
export function headGeometry(shape: HeadShape): BufferGeometry {
  let geometry = heads.get(shape)
  if (!geometry) {
    geometry = new SphereGeometry(1, 48, 40)
    const p = geometry.getAttribute('position')
    for (let i = 0; i < p.count; i += 1) p.setXYZ(i, ...(moulded([p.getX(i), p.getY(i), p.getZ(i)], shape).map((v) => v * SKULL) as [number, number, number]))
    geometry.computeVertexNormals()
    heads.set(shape, geometry)
  }
  return geometry
}

/** A place on the face, given how far round and how far up. */
export function onFace(shape: HeadShape, yaw: number, pitch: number, lift = 0): [number, number, number] {
  const dir: [number, number, number] = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
  const r = SKULL + lift
  return moulded(dir, shape).map((v) => v * r) as [number, number, number]
}

/** A drawn line that follows the face. `bend` is up at the ends when positive. */
const lines = new Map<string, TubeGeometry>()
export function faceLine(shape: HeadShape, { pitch, yaw = 0, half, bend = 0, tilt = 0, thick = 0.009, lift = 0.003 }: { pitch: number; yaw?: number; half: number; bend?: number; tilt?: number; thick?: number; lift?: number }): TubeGeometry {
  const key = [HEAD_SHAPES.indexOf(shape), pitch, yaw, half, bend, tilt, thick, lift].join()
  let geometry = lines.get(key)
  if (!geometry) {
    const points = Array.from({ length: 11 }, (_, i) => {
      const t = i / 5 - 1
      return new Vector3(...onFace(shape, yaw + t * half, pitch + (t * t - 0.5) * bend + t * tilt, lift))
    })
    geometry = new TubeGeometry(new CatmullRomCurve3(points), 24, thick, 8)
    lines.set(key, geometry)
  }
  return geometry
}
