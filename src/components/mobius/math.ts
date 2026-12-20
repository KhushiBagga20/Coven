/**
 * The Möbius strip: a ribbon given one half-turn before its ends are joined.
 *
 * Described as a *thick* ribbon, because a flat one has no edge for the light
 * to catch. The cross-section is a soft-cornered bar; it is swept round a
 * circle while rotating by half of however far it has gone, so after one lap it
 * arrives upside down and fits its own start exactly. One side, one edge.
 *
 * Shared by the three.js version and the plain-canvas one, so the two are the
 * same object and can be swapped while somebody is looking.
 */
export type Vec = [number, number, number]

export const RADIUS = 1
export const HALF_WIDTH = 0.46
export const HALF_THICK = 0.055

/** Around the cross-section, `v` from 0 to 1. A bar with rounded ends. */
export function section(v: number): [number, number] {
  const a = v * Math.PI * 2
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [Math.sign(c) * Math.abs(c) ** 0.42 * HALF_WIDTH, Math.sign(s) * Math.abs(s) ** 0.62 * HALF_THICK]
}

/** A point on the ribbon. `u` runs 0 to 1 along the loop. */
export function ribbon(u: number, across: number, out: number): Vec {
  const t = u * Math.PI * 2
  const half = t / 2 + 0.5
  /* A slow rise and fall stops it lying flat, which is what makes the twist read. */
  const lift = Math.sin(t) * 0.16
  const r = RADIUS + across * Math.cos(half) - out * Math.sin(half)
  return [r * Math.cos(t), across * Math.sin(half) + out * Math.cos(half) + lift, r * Math.sin(t)]
}

/**
 * Checks, as a board wrapped round the loop.
 *
 * An odd number along and an even number across is the only arrangement that
 * meets itself: the half-turn swaps left for right at the join, and that swap
 * has to land on the opposite colour.
 */
export const CHECKS_ALONG = 21
export const CHECKS_ACROSS = 2

export function isDark(u: number, across: number) {
  const column = Math.floor(u * CHECKS_ALONG)
  const row = across > 0 ? 1 : 0
  return (((column + row) % 2) + 2) % 2 === 1
}
