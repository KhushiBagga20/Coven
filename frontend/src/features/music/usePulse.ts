import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useMusic } from '@/features/music/MusicContext'
import { beatOfWords, findTempo, tapped, type Beat } from '@/features/music/tempo'
import type { LyricLine } from '@/features/music/types'

/** Where the beat is this instant. Read by the floor and the record, once a frame. */
export type Pulse = {
  /** 1 on the beat, falling away until the next. */
  hit: number
  /** Beats so far, counting up smoothly: 12.5 is halfway between two. */
  at: number
}

const KEPT = 'coven.beat.'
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

/** With no tempo to go on, the room breathes at this instead: beats a second. */
const BREATH = 1 / 3.2

/**
 * The song's beat.
 *
 * An uploaded song is heard for real. A YouTube one can't be, so its tempo
 * comes from a sample of the same song and its beat from the words, or from
 * you: tapping the record sets it. See tempo.ts.
 */
export function usePulse(lines: LyricLine[] | null) {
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
    if (!key || !song || heard || kept(key)?.bpm) return
    let live = true
    findTempo(song.title, song.artist, song.duration).then((bpm) => {
      if (!live) return
      setBeat((now) => {
        const next = { bpm: bpm ?? now?.bpm ?? null, on: now?.on ?? null, taps: now?.taps ?? [] }
        if (next.bpm) keep(key, next)
        return next
      })
    }).catch(() => undefined)
    return () => { live = false }
  }, [key, heard])

  const sung = useMemo(() => (beat?.bpm && beat.on === null && lines ? beatOfWords(lines, beat.bpm) : null), [beat, lines])

  /* The player only says where it is a few times a second, so what's between is filled in. It
     reports late and never early, so the furthest-on reading is the true one. */
  const clock = useRef<() => number>(() => 0)
  clock.current = () => handle?.getPosition() ?? targetPosition()
  const ahead = useRef<number | null>(null)
  const now = useCallback(() => {
    const time = performance.now() / 1000
    const gap = clock.current() - time
    const was = ahead.current
    ahead.current = was === null || Math.abs(gap - was) > 0.4 ? gap : Math.max(gap, was - 0.0002)
    return time + ahead.current
  }, [])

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

  const memory = useRef({ floor: 1, peak: 0, hit: 0, beats: 0, at: 0, then: 0, last: 0 })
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
      const push = low < 0.05 ? 0 : (low - m.floor) / Math.max(0.12, m.peak - m.floor)
      m.hit = Math.max(push, m.hit * 0.0068 ** passed)
      if (push > 0.65 && time - m.last > 300) {
        m.beats += 1
        m.last = time
      }
      m.at += (m.beats - m.at) * (1 - 0.0005 ** passed)
      return { hit: m.hit, at: m.at }
    }
    if (!beat?.bpm) {
      m.at += passed * BREATH
      return { hit: 0.5 + 0.5 * Math.cos(2 * Math.PI * m.at), at: m.at }
    }
    /* Never quicker than three a second: past that it's a strobe, and strobes hurt people. */
    const length = (60 / beat.bpm) * (beat.bpm > 176 ? 2 : 1)
    const at = (now() - (beat.on ?? sung ?? 0)) / length
    return { hit: Math.exp(-4.4 * (at - Math.floor(at))), at }
  }, [beat, sung, now])

  /** The record was tapped. On YouTube that sets the beat; an uploaded song needs no telling. */
  const tap = useCallback(() => {
    if (!key || !playing || ears.current) return
    const at = now()
    setBeat((before) => {
      const next = tapped(before ?? { bpm: null, on: null, taps: [] }, at)
      keep(key, next)
      return next
    })
  }, [key, playing, now])

  return { read, tap, playing, tappable: !heard && playing, set: beat !== null && beat.on !== null && beat.bpm !== null }
}
