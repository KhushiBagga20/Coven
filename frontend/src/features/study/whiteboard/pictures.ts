import { API_BASE, API_HEADERS, getToken } from '@/lib/config'

/**
 * Pictures on a whiteboard.
 *
 * They belong to the room, so they're fetched with your session rather than
 * linked to. Anything put on a page is shrunk first: a phone photo is ten
 * times bigger than a page can show.
 */
const LARGEST = 1600

const headers = (): Record<string, string> => {
  const token = getToken()
  return { ...API_HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}
const at = (roomId: string, boardId: string) => `${API_BASE}/api/rooms/${roomId}/study/whiteboards/${boardId}/pictures`

export function pictureShelf(roomId: string, boardId: string, onReady: () => void) {
  const have = new Map<string, ImageBitmap | null>()
  let open = true

  const fetchOne = async (file: string, tries = 0): Promise<void> => {
    try {
      const answer = await fetch(`${at(roomId, boardId)}/${file}`, { credentials: 'include', headers: headers() })
      if (!answer.ok) throw new Error(String(answer.status))
      const image = await createImageBitmap(await answer.blob())
      if (!open) return image.close()
      have.set(file, image)
      onReady()
    } catch {
      if (open && tries < 4) setTimeout(() => void fetchOne(file, tries + 1), 1500 * 2 ** tries)
    }
  }

  return {
    get: (file: string) => {
      if (!have.has(file)) { have.set(file, null); void fetchOne(file) }
      return have.get(file) ?? null
    },
    close: () => {
      open = false
      for (const image of have.values()) image?.close()
      have.clear()
    },
  }
}

const blobOf = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86))

async function shrink(file: Blob) {
  const image = await createImageBitmap(file).catch(() => { throw new Error('That isn’t a picture we can open. Try a PNG or a JPEG.') })
  const k = Math.min(1, LARGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * k))
  canvas.height = Math.max(1, Math.round(image.height * k))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser can’t prepare pictures.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  let blob = await blobOf(canvas, 'image/webp')
  if (blob?.type !== 'image/webp') {
    /* Safari hands back a PNG instead, which can be enormous. */
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    blob = await blobOf(canvas, 'image/jpeg')
  }
  if (!blob) throw new Error('This browser can’t prepare pictures.')
  return { blob, width: canvas.width, height: canvas.height }
}

export async function sendPicture(roomId: string, boardId: string, file: Blob) {
  const { blob, width, height } = await shrink(file)
  let answer: Response
  try {
    answer = await fetch(at(roomId, boardId), { method: 'POST', credentials: 'include', headers: { ...headers(), 'Content-Type': blob.type }, body: blob })
  } catch {
    throw new Error('The picture didn’t get to the server. Check your connection and try again.')
  }
  const body = (await answer.json().catch(() => null)) as { file?: string; error?: string } | null
  if (!answer.ok || !body?.file) throw new Error(body?.error ?? 'The picture didn’t get to the server. Try again.')
  return { file: body.file, width, height }
}
