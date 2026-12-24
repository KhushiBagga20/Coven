import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'

import { formatTime, type WatchItem } from '@/features/watch/types'

/**
 * Co-watching something we are not allowed to embed.
 *
 * Netflix, Prime, Disney+ and the rest expose no playback API and their players
 * are DRM-sandboxed, so there is no honest way to observe or drive them from
 * here. Rather than ship a player that silently desynchronises, the room syncs
 * the one thing it legitimately can: a clock. Everyone opens the title in their
 * own tab, the room counts down, and the shared timer is the reference to jump
 * back to when someone falls behind.
 */
export function ExternalBeacon({
  item,
  position,
  playing,
}: {
  item: WatchItem
  /** The room's shared clock, in seconds. */
  position: number
  playing: boolean
}) {
  const [now, setNow] = useState(position)

  /* Ticks locally between snapshots so the clock reads smoothly; the value it
     starts from is always the server's, so it can't drift on its own. */
  useEffect(() => {
    setNow(position)
    if (!playing) return

    const started = performance.now()
    const frame = setInterval(() => {
      setNow(position + (performance.now() - started) / 1000)
    }, 250)

    return () => clearInterval(frame)
  }, [position, playing])

  const link = /^https?:\/\//i.test(item.ref) ? item.ref : null
  const counting = playing && now < 3

  return (
    <div data-lenis-prevent className="absolute inset-0 flex overflow-auto bg-hearts p-6 text-center text-bone sm:p-12">
      <div className="m-auto flex flex-col items-center">
        <p className="title tabular-nums text-[clamp(4.5rem,17vw,13rem)] leading-[0.9]" aria-live={counting ? 'assertive' : undefined}>{counting ? Math.max(1, Math.ceil(3 - now)) : formatTime(Math.max(0, now))}</p>
        <p className="mt-5 max-w-[44ch] text-[1.15rem]">{playing ? 'This is where everyone is. Match it in your own player.' : 'Open it in your own tab, then press play here and everyone counts in together.'}</p>
        {link && <a href={link} target="_blank" rel="noreferrer noopener" className="btn mt-7 [--key:var(--color-bone)] text-press">Open it <ExternalLink aria-hidden className="size-4.5" /></a>}
      </div>
    </div>
  )
}
