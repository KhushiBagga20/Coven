import { Mesh, type BufferGeometry, type Material, type Object3D } from 'three'

export type Triple = [number, number, number]

/** Add one shape to something. The figure is a few dozen of these. */
export function put(parent: Object3D, geometry: BufferGeometry, material: Material, at: Triple = [0, 0, 0], turn: Triple = [0, 0, 0], size: Triple | number = 1) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...at)
  mesh.rotation.set(...turn)
  if (typeof size === 'number') mesh.scale.setScalar(size)
  else mesh.scale.set(...size)
  parent.add(mesh)
  return mesh
}
