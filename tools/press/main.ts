import { press } from '../../src/features/print/press'
import { PICTURES } from './scenes'

/**
 * Prints every illustration and hands it to the little server that saves it.
 * Run `npm run press`, and open the address it gives.
 */
const only = new URLSearchParams(location.search).get('only')
const status = document.getElementById('status')!

function grain(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const data = ctx.getImageData(0, 0, width, height)
  let seed = 7
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < data.data.length; i += 4) {
    /* Fine tooth everywhere, and the odd fleck where the ink didn't take. */
    const n = (next() - 0.5) * 13
    const fleck = next() > 0.9988 ? 34 : 0
    for (let k = 0; k < 3; k += 1) data.data[i + k] = data.data[i + k]! + n + fleck
  }
  ctx.putImageData(data, 0, 0)
}

async function run() {
  await Promise.all(['Gloock'].map((font) => document.fonts.load(`80px ${font}`)))
  for (const picture of PICTURES.filter((p) => !only || p.name.includes(only))) {
    status.textContent = picture.name
    const { floor, objects, camera } = picture.make()
    /* Printed at twice the size and reduced, for edges as smooth as a real press. */
    const big = press({ floor, objects, camera, width: picture.width * 2, height: picture.height * 2, shadow: picture.shadow })
    const out = document.createElement('canvas')
    out.width = picture.width
    out.height = picture.height
    const ctx = out.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    if (picture.ground) {
      ctx.fillStyle = picture.ground
      ctx.fillRect(0, 0, out.width, out.height)
    }
    ctx.drawImage(big, 0, 0, out.width, out.height)
    grain(ctx, out.width, out.height)
    document.getElementById('sheet')!.append(out)
    const blob = await new Promise<Blob | null>((done) => out.toBlob(done, 'image/webp', 0.8))
    await fetch(`/__press/${picture.name}.webp`, { method: 'POST', body: blob })
  }
  status.textContent = 'done'
}
void run()
