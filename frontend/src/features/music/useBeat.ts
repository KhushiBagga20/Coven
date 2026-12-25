import { useEffect, type RefObject } from 'react'

import { ripple } from '@/features/play/Board'
import { calm } from '@/lib/motion'

/**
 * The room moving with the song.
 *
 * Sets `--beat` (0 to 1) on the record and drops a ring of light on the board
 * from under it. Uploaded songs play through our own audio graph, so that's
 * the real low end. YouTube's sound can't be listened to, so there the light
 * goes out once a turn of the record instead of pretending to hear a beat.
 */
export function useBeat(disc: RefObject<HTMLElement | null>, source: MediaElementAudioSourceNode | null, playing: boolean) {
  useEffect(() => {
    if (!playing || calm()) return
    const drop = (reach: number) => {
      const node = disc.current
      const box = node?.getBoundingClientRect()
      if (box?.width && !document.hidden) ripple(box.left + box.width / 2, box.top + box.height / 2, reach)
    }
    if (!source) {
      const id = window.setInterval(() => drop(13), 3400)
      return () => window.clearInterval(id)
    }
    const analyser = source.context.createAnalyser()
    analyser.fftSize = 512
    analyser.smoothingTimeConstant = 0.55
    source.connect(analyser)
    const levels = new Uint8Array(analyser.frequencyBinCount)
    let [frame, floor, peak, last, shown, then] = [0, 1, 0, 0, 0, 0]
    const look = (now: number) => {
      /* By the clock and not by the frame, so a fast screen doesn't fade it sooner. */
      const frames = then ? Math.min(60, (now - then) / 16.7) : 1
      then = now
      const drift = 1 - 0.992 ** frames
      analyser.getByteFrequencyData(levels)
      let low = 0
      for (let i = 0; i < 5; i += 1) low += levels[i]! / (5 * 255)
      /* Between this song's own quiet and loud of the last few seconds, so a soft one
         still has a beat and a heavy one doesn't sit at full. */
      floor = low < floor ? low : floor + (low - floor) * drift
      peak = low > peak ? low : peak + (low - peak) * drift
      const push = low < 0.05 ? 0 : (low - floor) / Math.max(0.12, peak - floor)
      shown = push > shown ? push : Math.max(push, shown * 0.92 ** frames)
      disc.current?.style.setProperty('--beat', shown.toFixed(3))
      if (push > 0.7 && now - last > 1300) {
        last = now
        drop(13)
      }
      frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
    const node = disc.current
    return () => {
      cancelAnimationFrame(frame)
      try { source.disconnect(analyser) } catch { /* Already gone with the song. */ }
      node?.style.removeProperty('--beat')
    }
  }, [disc, source, playing])
}
