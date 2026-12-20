import { CovenLoader } from '@/components/mobius/Mobius'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useMusic } from '@/features/music/MusicContext'
import type { Lyrics } from '@/features/music/types'
import { activeLineAt } from '@/features/music/useLyrics'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'

/**
 * The words, following the record.
 *
 * The line being sung is the only one at full weight; everything else is
 * dimmed and smaller. That is the whole design — a lyric view is read at a
 * glance from across a room, so the question it answers has to be "where are
 * we" rather than "what does the page say".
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
  /* Set while this component is the one scrolling, so its own smooth scroll
     is not mistaken for the reader grabbing the view. */
  const selfScrolling = useRef(false)

  const lines = lyrics?.kind === 'synced' ? lyrics.lines : null
  const [, force] = useState(0)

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

    selfScrolling.current = true
    box.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' })
    /* Cleared on a timer rather than a scroll-end event, which Safari does
       not fire. Generous enough to cover a smooth scroll, short enough that a
       reader taking over immediately afterwards is still noticed. */
    window.setTimeout(() => {
      selfScrolling.current = false
    }, 700)
  }, [index, lines, reduced])

  /* A reader scrolling away should not be dragged back mid-verse. */
  useEffect(() => {
    const box = scroller.current
    if (!box) return

    const onScroll = () => {
      if (selfScrolling.current) return
      heldUntil.current = performance.now() + MANUAL_HOLD_MS
      /* Re-render so the "following" affordance updates immediately. */
      force((n) => n + 1)
    }

    box.addEventListener('scroll', onScroll, { passive: true })
    return () => box.removeEventListener('scroll', onScroll)
  }, [])

  const held = performance.now() < heldUntil.current

  const box = 'relative min-h-0 min-w-0 flex-1'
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
    <div className={cn(box, 'max-[899px]:min-h-[60vh]')}>
      {/* Air above and below, so the first and last lines can reach the middle. */}
      <div ref={scroller} data-lenis-prevent className="scrollbar-none absolute inset-0 overflow-y-auto overscroll-contain px-6 py-[36vh] sm:px-12">
        <div className="mx-auto max-w-3xl">
          {lyrics.lines.map((line, at) => {
            const current = at === index
            /* Instrumental gaps carry no words. Marked rather than skipped, because the pause is part of the song. */
            if (!line.text) return <div key={`${line.at}-${at}`} ref={(node) => { lineRefs.current[at] = node as unknown as HTMLButtonElement }} aria-hidden className={cn('my-4 h-[1.5px] w-16', current ? 'bg-chalk' : 'bg-line')} />
            return (
              <button key={`${line.at}-${at}`} ref={(node) => { lineRefs.current[at] = node }} type="button" onClick={() => onSeek(line.at)} aria-current={current ? 'true' : undefined} className={cn('title block w-full rounded-lg py-2 text-left text-[clamp(1.6rem,3.4vw,2.9rem)] leading-[1.12] transition-colors duration-300', current ? 'text-chalk' : at < index ? 'text-line' : 'text-dusk/60 hover:text-mist')}>{line.text}</button>
            )
          })}
        </div>
      </div>
      {held && <button type="button" onClick={() => { heldUntil.current = 0; force((n) => n + 1) }} className="btn btn-ink btn-small absolute bottom-5 left-1/2 -translate-x-1/2">Back to the song</button>}
    </div>
  )
}
