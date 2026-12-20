import {
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three'

/** Shared geometry. Built once, used by every figure on the page. */

export const HEAD = 0.32

export const ball = new SphereGeometry(1, 28, 20)
export const pebble = new SphereGeometry(1, 14, 10)
export const bowl = new SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2)
export const ring = new TorusGeometry(1, 0.2, 10, 32)
export const thinRing = new TorusGeometry(1, 0.11, 8, 32)
export const arch = new TorusGeometry(1, 0.15, 8, 18, Math.PI)
export const drum = new CylinderGeometry(1, 1, 1, 56)
export const cone = new CylinderGeometry(0.62, 1, 1, 24, 1, true)

export const limb = (radius: number, length: number) => new CapsuleGeometry(radius, length, 6, 14)
export const upperArm = limb(0.066, 0.13)
export const foreArm = limb(0.054, 0.12)
export const sleeve = limb(0.077, 0.12)
export const cuffArm = limb(0.064, 0.1)
export const thigh = limb(0.088, 0.13)
export const shin = limb(0.066, 0.13)

/** Round profiles, turned like a chess piece. Points are [radius, height]. */
export function turned(points: [number, number][], open = 0, segments = 32): LatheGeometry {
  const smooth = new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal')
    .getPoints(points.length * 5)
    .map((point) => new Vector2(Math.max(0.0001, point.x), point.y))
  return new LatheGeometry(smooth, segments, open, Math.PI * 2 - open * 2)
}

export const torso = turned([[0, -0.05], [0.13, -0.045], [0.2, 0.03], [0.205, 0.12], [0.175, 0.26], [0.14, 0.38], [0.085, 0.45], [0, 0.465]])

/**
 * A sphere pushed toward a cube. 2 is a ball; around 3 is a soft square. Heads
 * are never quite balls, which is most of what stops them looking like ones.
 */
const squircle = (x: number, y: number, z: number, p: number) =>
  1 / Math.pow(Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p, 1 / p)

const heads = new Map<number, BufferGeometry>()
export function headShape(p: number): BufferGeometry {
  let geometry = heads.get(p)
  if (!geometry) {
    geometry = new SphereGeometry(1, 40, 30)
    const position = geometry.getAttribute('position')
    for (let i = 0; i < position.count; i += 1) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
      const k = squircle(x, y, z, p)
      position.setXYZ(i, x * k, y * k, z * k)
    }
    geometry.computeVertexNormals()
    heads.set(p, geometry)
  }
  return geometry
}

/** A point on the face: degrees of turn and tilt in, a place on the skin out. */
export function onFace(yaw: number, pitch: number, p: number, lift = 0): [number, number, number] {
  const x = Math.sin(yaw) * Math.cos(pitch)
  const y = Math.sin(pitch)
  const z = Math.cos(yaw) * Math.cos(pitch)
  const r = HEAD * squircle(x, y, z, p) + lift
  return [x * r, y * r, z * r]
}

/** A line drawn on the skin, following its curve. Bend is a smile when positive. */
const lines = new Map<string, TubeGeometry>()
export function faceLine(p: number, pitch: number, half: number, bend: number, tilt = 0, thickness = 0.011, yaw = 0): TubeGeometry {
  const key = [p, pitch, half, bend, tilt, thickness, yaw].join()
  let geometry = lines.get(key)
  if (!geometry) {
    const points = Array.from({ length: 9 }, (_, i) => {
      const t = i / 4 - 1
      return new Vector3(...onFace(yaw + t * half, pitch + (t * t - 0.5) * bend + t * tilt, p, 0.004))
    })
    geometry = new TubeGeometry(new CatmullRomCurve3(points), 18, thickness, 8)
    lines.set(key, geometry)
  }
  return geometry
}
