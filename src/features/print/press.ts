import { Group, Scene, WebGLRenderer, type Camera, type Object3D } from 'three'

import { printScene } from './shader'

/**
 * The press: takes still pictures. One renderer for every still on the page,
 * lent out one picture at a time.
 */
let renderer: WebGLRenderer | null = null

export function press({ objects, floor = [], camera, width, height, shadow = null }: {
  objects: Object3D[]
  /** Drawn first and casts no shadow: boards, tables, the ground. */
  floor?: Object3D[]
  camera: Camera
  width: number
  height: number
  shadow?: string | null
}): HTMLCanvasElement {
  renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const ground = new Group()
  const cast = new Group()
  if (floor.length) ground.add(...floor)
  cast.add(...objects)
  scene.add(ground, cast)
  printScene(renderer, scene, camera, ground, cast, shadow)
  return renderer.domElement
}
