/**
 * Where each person's card is on screen.
 *
 * Emotes rise from the top of somebody's card and thrown things fly between
 * cards, so the effects layer measures them. Anything that draws the people in
 * a space puts `data-hub-member` on each one, inside a `data-hub-stage`.
 */
export type Anchor = { x: number; y: number; /** Roughly how big a person is on screen, for scaling effects. */ h: number }

export function anchorFor(id: string): Anchor | null {
  const card = document.querySelector<HTMLElement>(`[data-hub-member="${CSS.escape(id)}"]`)
  if (!card) return null
  const box = card.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height * 0.3, h: box.height * 1.8 }
}

/** Ask somebody's card to hop, because they just reacted. */
const waves = new EventTarget()
export function requestWave(id: string) {
  waves.dispatchEvent(new CustomEvent('wave', { detail: id }))
}
export function onWave(handler: (id: string) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<string>).detail)
  waves.addEventListener('wave', listener)
  return () => waves.removeEventListener('wave', listener)
}
