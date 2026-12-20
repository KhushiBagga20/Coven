import { PerspectiveCamera } from 'three'

import { press } from '@/features/print/press'
import { decodeAvatar } from './codec'
import { buildFigure } from './figure/figure'
import { jointsAt } from './rig'

/**
 * The photo booth. Faces are everywhere, and a live canvas for each would run
 * a page out of WebGL contexts, so everybody is photographed once and the
 * picture is used from then on.
 */
export type Shot = 'face' | 'body'

const shots = new Map<string, Promise<string | null>>()
let queue: Promise<unknown> = Promise.resolve()
const idle = () => new Promise<void>((done) => (window.requestIdleCallback ? window.requestIdleCallback(() => done(), { timeout: 200 }) : window.setTimeout(done, 16)))

async function take(code: string, shot: Shot): Promise<string | null> {
  const avatar = decodeAvatar(code)
  if (!avatar) return null
  await idle()
  const face = shot === 'face'
  const figure = buildFigure(avatar, { line: face ? 2.2 : 1.8 })
  figure.pose({ ...jointsAt({ pose: face ? 0 : avatar.pose, idle: 0, time: 0 }), headY: face ? 0.12 : 0 })
  figure.object.rotation.y = face ? 0.3 : 0.26
  const [width, height] = face ? [320, 320] : [360, 640]
  const camera = new PerspectiveCamera(face ? 9.4 : 15, width / height, 0.1, 50)
  camera.position.set(0, face ? 1.62 : 1.1, face ? 4.4 : 8.3)
  camera.lookAt(0, face ? 1.645 : 1.0, 0)
  const url = press({ objects: [figure.object], camera, width, height }).toDataURL('image/png')
  figure.dispose()
  return url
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
