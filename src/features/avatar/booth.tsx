import { useLayoutEffect } from 'react'
import { createRoot, type ReconcilerRoot } from '@react-three/fiber'
import { Vector3 } from 'three'

import { decodeAvatar } from './codec'
import { Folk, Lamp } from './Folk'

/**
 * The photo booth: one small hidden canvas that takes everyone's picture.
 *
 * Faces appear all over COVEN (the nav, member lists, tiles, game seats) and a
 * live canvas for each would run a page out of WebGL contexts. So each
 * character is rendered once here and used as an image from then on. One at a
 * time, between other work; loaded only when somebody needs a portrait.
 */
export type Shot = 'face' | 'body'

const SIZE = 256
const shots = new Map<string, Promise<string | null>>()
let queue: Promise<unknown> = Promise.resolve()
let booth: { canvas: HTMLCanvasElement; root: ReconcilerRoot<HTMLCanvasElement> } | null = null

async function open() {
  if (!booth) {
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const root = createRoot(canvas)
    await root.configure({
      flat: true,
      frameloop: 'never',
      dpr: 1,
      size: { width: SIZE, height: SIZE, top: 0, left: 0 },
      gl: { alpha: true, antialias: true, preserveDrawingBuffer: true },
    })
    booth = { canvas, root }
  }
  return booth
}

/** Says when the new sitter is actually in the chair, not merely asked for. */
function Seated({ onSeated }: { onSeated: () => void }) {
  useLayoutEffect(onSeated, [onSeated])
  return null
}

const idle = () => new Promise<void>((done) => (window.requestIdleCallback ? window.requestIdleCallback(() => done(), { timeout: 300 }) : window.setTimeout(done, 16)))

async function take(code: string, shot: Shot): Promise<string | null> {
  const avatar = decodeAvatar(code)
  if (!avatar) return null
  await idle()
  const { canvas, root } = await open()
  let store!: ReturnType<typeof root.render>
  await new Promise<void>((seated) => {
    store = root.render(
      <>
        <Lamp />
        <group key={code} rotation={[0, shot === 'face' ? 0.16 : 0.22, 0]}>
          <Folk avatar={shot === 'face' ? { ...avatar, pose: 0 } : avatar} still />
        </group>
        <Seated key={`${shot}${code}`} onSeated={seated} />
      </>,
    )
  })
  const { camera, gl, scene, advance } = store.getState()
  if (shot === 'face') camera.position.set(0, 1.37, 4.1)
  else camera.position.set(0, 1.02, 7.4)
  camera.lookAt(new Vector3(0, shot === 'face' ? 1.32 : 0.98, 0))
  Object.assign(camera, { fov: shot === 'face' ? 17 : 17.5 })
  camera.updateProjectionMatrix()
  advance(performance.now())
  gl.render(scene, camera)
  return canvas.toDataURL('image/png')
}

/** A transparent picture of a character, or null where one cannot be drawn. */
export function portrait(code: string, shot: Shot = 'face'): Promise<string | null> {
  const key = `${shot}:${code}`
  let picture = shots.get(key)
  if (!picture) {
    picture = queue.then(() => take(code, shot)).catch(() => null)
    queue = picture
    shots.set(key, picture)
    /* An hour in the wardrobe is hundreds of pictures. Let the oldest go. */
    if (shots.size > 400) shots.delete(shots.keys().next().value!)
  }
  return picture
}
