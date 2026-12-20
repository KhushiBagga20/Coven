/**
 * The inks.
 *
 * COVEN is printed, not painted: paper, black, one blue, and a red used the
 * way a printer uses a spot colour, for the one thing that matters. The rest
 * are for pictures only and never colour a control.
 */
export const INKS = {
  paper: '#f1e7cb',
  card: '#f9f2de',
  ink: '#16130f',
  blue: '#2331d6',
  red: '#e4452a',
  gold: '#eca62c',
  sage: '#a9bb8f',
  sky: '#a3c8dc',
  pink: '#ec93ad',
  lilac: '#b39be0',
  bottle: '#1f5247',
  oxblood: '#7c1f2b',
} as const

export type InkName = keyof typeof INKS

const read = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

export function mix(a: string, b: string, amount: number) {
  const [from, to] = [read(a), read(b)]
  return '#' + from.map((v, i) => Math.round(v + (to[i]! - v) * amount).toString(16).padStart(2, '0')).join('')
}

export const luminance = (hex: string) => read(hex).reduce((sum, v, i) => sum + (v / 255) * [0.3, 0.59, 0.11][i]!, 0)
