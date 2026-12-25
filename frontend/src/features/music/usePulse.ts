import { useCallback, useEffect, useRef, useState } from 'react'

import { useMusic } from '@/features/music/MusicContext'
import { findTempo, NO_BEAT, tapped, type Beat } from '@/features/music/tempo'

/** Where the beat is this instant. Read by the floor, once a frame. */
export type Pulse = {
  /** Swells to 1 on the beat and sinks away after it, always smoothly. */
  hit: number
  /** Beats so far: 12.5 is halfway between two. */
  at: number
  /** Beats a second. */
  rate: number
}

/* The first ones kept could have the wrong speed in them. */
const KEPT = 'coven.beat2.'
const kept = (key: string): Beat | null => {
  try {
    return JSON.parse(localStorage.getItem(KEPT + key) ?? 'null') as Beat | null
  } catch {
    return null
  }
}
const keep = (key: string, beat: Beat) => {
  try {
    localStorage.setItem(KEPT + key, JSON.stringify({ ...beat, taps: [] }))
  } catch {
    /* Counted again next time. */
  }
}

/** How far ahead to look, in seconds: easing the light, and getting it onto the screen, takes this long. */
const AHEAD = 0.06

/** With no tempo to go on, the light moves at this: beats a second. */
const EASY = 1.2

/**
 * A swell, `part` of the way from one beat to the next: up over the last sixth
 * of the way, down over most of what follows. Never a jump, which is the
 * difference between a light that breathes and one that flashes.
 */
export const swell = (part: number) => {
  if (part < 0.72) return 0.5 + 0.5 * Math.cos((Math.PI * part) / 0.72)
  if (part < 0.82) return 0
  return 0.5 - 0.5 * Math.cos((Math.PI * (part - 0.82)) / 0.18)
}

/**
 * The song's beat.
 *
 * An uploaded song is heard for real. A YouTube one can't be, so its speed
 * comes from a sample of the same song and its beat from you: tapping the
 * record sets it. Until then nothing pretends to be on the beat; the light only
 * moves at the song's speed. See tempo.ts.
 */
export function usePulse() {
  const { snapshot, analyserSource, handle, targetPosition } = useMusic()
  const track = snapshot?.track ?? null
  const playing = !!snapshot?.playing
  const heard = track?.source === 'file' ? analyserSource : null
  const key = track ? `${track.source}:${track.ref}` : null
  const [beat, setBeat] = useState<Beat | null>(null)

  const about = useRef(track)
  about.current = track
  useEffect(() => {
    setBeat(key ? kept(key) : null)
    const song = about.current
    if (!key || !song || song.source === 'file' || kept(key)?.bpm) return
    let live = true
    findTempo(song.title, song.artist, song.duration).then((found) => {
      if (!live || !found) return
      setBeat((now) => {
        const next = { ...NO_BEAT, ...now, ...found }
        keep(key, next)
        return next
      })
    }).catch(() => undefined)
    return () => { live = false }
  }, [key])

  /* The player's own clock, which is good to a few thousandths of a second. */
  const clock = useRef<() => number>(() => 0)
  clock.current = () => handle?.getPosition() ?? targetPosition()

  const ears = useRef<{ analyser: AnalyserNode; levels: Uint8Array<ArrayBuffer> } | null>(null)
  useEffect(() => {
    if (!heard) return
    const analyser = heard.context.createAnalyser()
    analyser.fftSize = 512
    analyser.smoothingTimeConstant = 0.5
    heard.connect(analyser)
    ears.current = { analyser, levels: new Uint8Array(analyser.frequencyBinCount) }
    return () => {
      ears.current = null
      try { heard.disconnect(analyser) } catch { /* Already gone with the song. */ }
    }
  }, [heard])

  const memory = useRef({ floor: 1, peak: 0, hit: 0, up: false, at: 0, rate: EASY, then: 0, last: 0 })
  const read = useCallback((): Pulse => {
    const time = performance.now()
    const m = memory.current
    const passed = Math.min(0.25, (time - m.then) / 1000)
    m.then = time
    if (ears.current) {
      const { analyser, levels } = ears.current
      analyser.getByteFrequencyData(levels)
      let low = 0
      for (let i = 0; i < 5; i += 1) low += levels[i]! / (5 * 255)
      /* Between this song's own quiet and loud of the last few seconds, so a soft one still
         has a beat and a heavy one doesn't sit at full. By the clock, not by the frame. */
      const drift = 1 - 0.617 ** passed
      m.floor = low < m.floor ? low : m.floor + (low - m.floor) * drift
      m.peak = low > m.peak ? low : m.peak + (low - m.peak) * drift
      const push = low < 0.05 ? 0 : Math.min(1, (low - m.floor) / Math.max(0.12, m.peak - m.floor))
      /* Eased both ways: quick up, slow down. */
      m.hit += (push - m.hit) * (1 - Math.exp(-passed / (push > m.hit ? 0.05 : 0.22)))
      m.at += passed * m.rate
      if (push > 0.65 && !m.up && time - m.last > 300) {
        const gap = (time - m.last) / 1000
        if (gap < 1.2) m.rate += (1 / gap - m.rate) * 0.12
        m.at += (Math.round(m.at) - m.at) * 0.2
        m.last = time
      }
      m.up = push > (m.up ? 0.4 : 0.65)
      return { hit: m.hit, at: m.at, rate: m.rate }
    }
    if (!beat?.bpm) {
      m.at += passed * EASY
      return { hit: 0, at: m.at, rate: EASY }
    }
    const rate = beat.bpm / 60
    const now = clock.current() + AHEAD
    const at = (now - (beat.on ?? 0)) * rate
    /* On a quick song, every other beat: more than about two swells a second is too busy to watch. */
    const every = beat.bpm > 130 ? 2 : 1
    const part = at / every - Math.floor(at / every)
    /* Let go of gently, once the speed can't be trusted this far from the last tap. */
    const trust = beat.on === null ? 0 : Math.min(1, Math.max(0, 2 - (2 * Math.abs(now - beat.on)) / Math.max(1, beat.good)))
    return { hit: swell(part) * trust, at, rate }
  }, [beat])

  /** The record was tapped. On YouTube that sets the beat; an uploaded song needs no telling. */
  const tap = useCallback(() => {
    if (!key || !playing || ears.current) return
    const at = clock.current()
    setBeat((before) => {
      const next = tapped(before ?? NO_BEAT, at)
      keep(key, next)
      return next
    })
  }, [key, playing])

  return { read, tap, playing, tappable: !heard && playing, set: !!beat?.bpm && beat.on !== null }
}
