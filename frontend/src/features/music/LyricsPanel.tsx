import { CovenLoader } from '@/components/mobius/Mobius'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useMusic } from '@/features/music/MusicContext'
import type { Lyrics } from '@/features/music/types'
import { activeLineAt } from '@/features/music/useLyrics'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn, type CSSVars } from '@/lib/utils'

/**
 * The words, following the record.
 *
 * Written straight onto the room, with no box round them. The line being sung
 * is full size and fills with light as it goes; the others get smaller, softer
 * and dimmer the further they are from it. A lyric view is read at a glance
 * from across a room, so the question it answers has to be "where are we"
 * rather than "what does the page say".
 *
 * Lines are seekable. Once the words are on screen with timings against them,
 * they are the most precise scrubber the song has, and tapping the line you
 * want is a better way back to a chorus than dragging a bar.
 */

/** How long to leave the view alone after somebody scrolls it themselves. */
const MANUAL_HOLD_MS = 6000

export function LyricsPanel({
  lyrics,
  loading,
  onSeek,
}: {
  lyrics: Lyrics | null
  loading: boolean
  onSeek: (seconds: number) => void
}) {
  const { handle, targetPosition } = useMusic()
  const reduced = usePrefersReducedMotion()

  const scroller = useRef<HTMLDivElement>(null)
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([])
  /* When the reader took over. Autoscroll stands down until it lapses. */
  const heldUntil = useRef(0)

  const lines = lyrics?.kind === 'synced' ? lyrics.lines : null

  /* A reader looking around should not be dragged back mid-verse. Their hand on it
     is what counts, not the scroll itself, which this does plenty of on its own. */
  const [held, setHeld] = useState(false)
  const lapse = useRef(0)
  const follow = () => {
    window.clearTimeout(lapse.current)
    heldUntil.current = 0
    setHeld(false)
  }
  const wander = () => {
    if (!lines) return
    heldUntil.current = performance.now() + MANUAL_HOLD_MS
    setHeld(true)
    window.clearTimeout(lapse.current)
    lapse.current = window.setTimeout(follow, MANUAL_HOLD_MS)
  }
  useEffect(() => () => window.clearTimeout(lapse.current), [])

  /*
   * The sung line is found from the player's own clock, read per frame.
   *
   * The context's own `position` is sampled on a 250ms timer, which is right
   * for a progress bar — a scrubber that moved more often would not look any
   * different. It is wrong for this: a line whose timestamp falls just after a
   * tick cannot light until the next one, so the words trail the voice by up
   * to a quarter of a second, and by an amount that changes from line to line.
   *
   * Reading the clock directly costs nothing, because the index is what gets
   * stored and the index changes a few times a minute, not sixty times a
   * second. The frame loop looks at every frame; React hears about almost
   * none of them.
   */
  const [index, setIndex] = useState(-1)
  const indexRef = useRef(-1)

  /* Through refs, so the loop below never needs rebuilding as these change. */
  const linesRef = useRef(lines)
  linesRef.current = lines
  const clock = useRef<() => number>(() => 0)
  clock.current = () => handle?.getPosition() ?? targetPosition()

  useEffect(() => {
    if (!lines) {
      indexRef.current = -1
      setIndex(-1)
      return
    }

    let frame = 0
    const read = () => {
      const current = linesRef.current
      if (current) {
        const next = activeLineAt(current, clock.current())
        if (next !== indexRef.current) {
          indexRef.current = next
          setIndex(next)
        }
        /* How much of the line has gone. Until the next one starts, or as long as
           saying it would take, so it doesn't crawl through a held silence. */
        const line = current[next]
        const node = lineRefs.current[next]
        if (line && node) {
          const lasts = Math.max(0.6, Math.min((current[next + 1]?.at ?? Infinity) - line.at, 0.7 + line.text.length * 0.085))
          const gone = Math.min(1, (clock.current() - line.at) / lasts)
          node.style.setProperty('--sung', `${(gone * 104).toFixed(1)}%`)
        }
      }
      frame = requestAnimationFrame(read)
    }
    frame = requestAnimationFrame(read)
    return () => cancelAnimationFrame(frame)
    /* Keyed on the lyric set, not on the clock — the clock is a ref. */
  }, [lines])

  /* Keep the active line centred. Layout effect so it is never painted in the
     wrong place first, which reads as a stutter on every line change. */
  useLayoutEffect(() => {
    if (!lines || index < 0) return
    if (performance.now() < heldUntil.current) return

    const node = lineRefs.current[index]
    const box = scroller.current
    if (!node || !box) return

    const target = node.offsetTop - box.clientHeight / 2 + node.clientHeight / 2
    if (Math.abs(box.scrollTop - target) < 4) return

    box.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' })
  }, [index, lines, reduced, held])

  const box = 'relative min-h-0 min-w-0 flex-1 overflow-hidden'
  if (loading) return <CovenLoader line="Finding the words" className={box} />
  if (!lyrics || lyrics.kind === 'none') return <div className={cn(box, 'grid place-items-center p-8')}><p className="max-w-[40ch] text-center text-mist">Nobody’s written the words down for this one. New and regional songs are often missing.</p></div>
  if (lyrics.kind === 'plain') {
    return (
      <div ref={scroller} data-lenis-prevent className={cn(box, 'overflow-y-auto overscroll-contain px-6 py-12 sm:px-12')}>
        <p className="title mx-auto max-w-3xl whitespace-pre-wrap text-[1.6rem] leading-[1.5]">{lyrics.plain}</p>
      </div>
    )
  }
  return (
    <div className={cn(box, 'arrive')}>
      {/* Air above and below, so the first and last lines can reach the middle. */}
      <div ref={scroller} data-lenis-prevent onWheel={wander} onTouchMove={wander} className="words scrollbar-none absolute inset-0 overflow-y-auto overscroll-contain px-6 sm:px-10">
        <div className="mx-auto max-w-[46rem] py-[36vh]">
          {lyrics.lines.map((line, at) => {
            const current = at === index
            const away = Math.abs(at - Math.max(0, index))
            const fade = { '--near': (at < index ? 0.42 : 0.72) * Math.max(0.35, 1 - (away - 1) * 0.16), '--soft': `${held ? 0 : Math.min(3, Math.max(0, away - 1) * 0.7)}px` } as CSSVars
            /* Instrumental gaps carry no words. Marked rather than skipped, because the pause is part of the song. */
            if (!line.text) return <div key={`${line.at}-${at}`} ref={(node) => { lineRefs.current[at] = node as unknown as HTMLButtonElement }} aria-hidden className={cn('flex gap-3 py-4 transition-opacity duration-500', current ? 'opacity-100' : 'opacity-25')}>{[0, 1, 2].map((one) => <span key={one} className="size-3.5 rotate-45 rounded-[0.15rem] bg-hearts" />)}</div>
            return <button key={`${line.at}-${at}`} ref={(node) => { lineRefs.current[at] = node }} type="button" onClick={() => { follow(); onSeek(line.at) }} aria-current={current ? 'true' : undefined} style={fade} className="word-line title text-[clamp(2rem,4.1vw,3.7rem)] leading-[1.04]"><span>{line.text}</span></button>
          })}
        </div>
      </div>
      {held && <button type="button" onClick={follow} className="btn btn-ink btn-small absolute bottom-4 left-1/2 -translate-x-1/2">Back to the song</button>}
    </div>
  )
}
