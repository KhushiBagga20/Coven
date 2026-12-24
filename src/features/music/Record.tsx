import { useEffect, useState, type CSSProperties } from 'react'

import { rankOf } from '@/features/deck/Card'
import { Pip } from '@/features/deck/pieces'
import { cn } from '@/lib/utils'

/**
 * How far to zoom a cover so a circle shows only the art.
 *
 * YouTube's standard thumbnails are 4:3 with the picture letterboxed inside
 * them — and for a "Topic" upload the picture is itself a square cover
 * pillarboxed into 16:9. Cropped to a circle as-is, that leaves black bars
 * across the top and bottom of the record. Zooming by 4/3 cuts exactly to the
 * square in the middle, which is the album art.
 */
function coverCrop(artwork: string): CSSProperties | undefined {
  if (/ytimg\.com\/vi\/[^/]+\/(hq|mq|sd)?default\.jpg/.test(artwork)) {
    return { transform: 'scale(1.34)' }
  }
  return undefined
}

/**
 * The sharpest cover YouTube has for this video.
 *
 * Songs arrive with YouTube's 480×360 thumbnail. Cropped to its middle square
 * and stretched across a record half a phone wide — at two or three device
 * pixels per point — that is a blur. The 1280×720 version usually exists; when
 * it doesn't, YouTube answers with a 120×90 grey placeholder rather than an
 * error, so the size is checked. Falls back to 640×480, then to what we had.
 */
function useSharpCover(artwork: string | null) {
  const [best, setBest] = useState(artwork)
  useEffect(() => {
    setBest(artwork)
    const match = artwork?.match(/^(https:\/\/i\.ytimg\.com\/vi\/[^/]+\/)(hq|mq|sd)?default\.jpg/)
    if (!match) return
    let cancelled = false
    const tryLoad = (url: string) =>
      new Promise<boolean>((resolve) => {
        const image = new Image()
        image.onload = () => resolve(image.naturalWidth > 200)
        image.onerror = () => resolve(false)
        image.src = url
      })
    void (async () => {
      for (const name of ['maxresdefault', 'sddefault']) {
        const url = `${match[1]}${name}.jpg`
        if (await tryLoad(url)) {
          if (!cancelled) setBest(url)
          return
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [artwork])
  return best
}

/**
 * What's on: the sleeve, with the record half out of it.
 *
 * The record turns while the room is playing and stops when it isn't, which is
 * the only thing anyone needs to read off it from across a room.
 */
export function Record({ artwork, title, playing, className }: { artwork: string | null; /** For the letter in the corner of the sleeve. */ title: string; playing: boolean; className?: string }) {
  const cover = useSharpCover(artwork)
  const image = (round: boolean) => cover
    ? <img src={cover} alt="" draggable={false} className={cn('size-full object-cover', round && 'rounded-full')} style={coverCrop(cover)} />
    : <svg viewBox="0 0 100 100" className="size-full"><rect width="100" height="100" fill="#f5eee1" /><circle cx="50" cy="50" r="31" fill="#d61a2c" /><path d="M50 19a31 31 0 0 1 0 62z" fill="#0c0a0a" /><circle cx="50" cy="50" r="5" fill="#0c0a0a" /></svg>
  const notch = <span className="notch @max-[9rem]:hidden!">{rankOf(title)}<Pip suit="diamonds" /></span>
  return (
    <div aria-hidden className={cn('@container relative aspect-[1.42]', className)}>
      <div className="absolute inset-y-[3%] right-0 aspect-square rounded-full border border-line" style={{ background: 'repeating-radial-gradient(circle at center, #0c0a0a 0 3px, #372c2b 3px 4px)', animation: 'music-spin 3.4s linear infinite', animationPlayState: playing ? 'running' : 'paused' }}>
        <span className="absolute inset-[33%] overflow-hidden rounded-full">{image(true)}</span>
        <span className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bone" />
      </div>
      {/* The sleeve is a diamond, the same as a film is a heart. */}
      <div className="picture-card absolute! @max-[9rem]:rounded-[0.55rem]! @max-[9rem]:border-3! inset-y-0 left-0 aspect-square"><span className="art bg-bone @max-[9rem]:rounded-[0.35rem]!">{image(false)}</span>{notch}{notch}</div>
    </div>
  )
}
