import type { Transition } from 'framer-motion'

/** How things move. Pick by weight: a key snaps, a card has some bounce, a page is heavy. */
export const SPRING = {
  key: { type: 'spring', stiffness: 620, damping: 34 },
  card: { type: 'spring', stiffness: 320, damping: 24, mass: 0.9 },
  toss: { type: 'spring', stiffness: 260, damping: 15 },
  page: { type: 'spring', stiffness: 240, damping: 30 },
} satisfies Record<string, Transition>

export const OUT = [0.16, 1, 0.3, 1] as const

/**
 * Where the last press was, so a change of page can start from under the
 * finger. A key press starts from the middle of whatever had focus.
 */
let last: { x: number; y: number; at: number } | null = null
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (event) => { last = { x: event.clientX, y: event.clientY, at: performance.now() } }, { capture: true, passive: true })
export function pressPoint() {
  if (last && performance.now() - last.at < 1200) return { x: last.x, y: last.y }
  const box = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null
  return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
