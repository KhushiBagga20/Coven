import { useId, type ReactNode, type SVGProps } from 'react'

/**
 * The illustration kit.
 *
 * Every drawing in COVEN is assembled from these: turned chess pieces, dice,
 * dominoes, cards. Each is two flat tones with a hard edge between them, lit
 * from the upper left, throwing a long shadow to the right. They are drawn as
 * groups with the foot of the piece at (0, 0), so a poster is a list of
 * positions rather than a list of paths.
 */
export type Tone = { lit: string; shade: string }

export const TONES = {
  butter: { lit: 'var(--color-butter)', shade: 'var(--color-butter-deep)' },
  cream: { lit: 'var(--color-paper)', shade: 'var(--color-cream-deep)' },
  cobalt: { lit: 'var(--color-cobalt)', shade: 'var(--color-cobalt-deep)' },
  peri: { lit: 'var(--color-peri)', shade: 'var(--color-peri-deep)' },
  teal: { lit: 'var(--color-teal)', shade: 'var(--color-teal-deep)' },
  lagoon: { lit: 'var(--color-lagoon)', shade: 'var(--color-lagoon-deep)' },
  lilac: { lit: 'var(--color-lavender)', shade: 'var(--color-lavender-deep)' },
  mint: { lit: 'var(--color-mint)', shade: 'var(--color-mint-deep)' },
  plum: { lit: '#6b4187', shade: 'var(--color-plum)' },
  ink: { lit: '#2f3872', shade: 'var(--color-ink)' },
  rose: { lit: 'var(--color-rose)', shade: '#c9799c' },
  pistachio: { lit: 'var(--color-pistachio)', shade: 'var(--color-pistachio-deep)' },
} satisfies Record<string, Tone>

export type ToneName = keyof typeof TONES

type Place = { x?: number; y?: number; scale?: number; turn?: number; tone?: ToneName; shadow?: string | false }

const placed = ({ x = 0, y = 0, scale = 1, turn = 0 }: Place) => `translate(${x} ${y}) rotate(${turn}) scale(${scale})`

/** A profile turned on a lathe, seen flat: [half-width, height] from the foot up. */
function outline(profile: [number, number][]) {
  const right = profile.map(([r, h]) => [r, -h] as const)
  const all = [...right, ...right.map(([x, y]) => [-x, y] as const).reverse()]
  const at = (i: number) => all[(i + all.length) % all.length]!
  let d = `M${at(0).join(' ')}`
  for (let i = 0; i < all.length; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const k = 0.15
    d += `C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) * k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) * k).toFixed(1)} ${p2.join(' ')}`
  }
  return d + 'Z'
}

const FOOT: [number, number][] = [[36, 0], [38, 9], [32, 15], [30, 22], [21, 30]]
const PATHS = {
  pawn: outline([...FOOT, [13, 58], [13, 66], [22, 71], [13, 77], [21, 88], [23, 99], [18, 112], [7, 119]]),
  rook: outline([...FOOT, [17, 70], [20, 84], [29, 88], [30, 100], [30, 118], [29, 119]]) + 'M-30 -116h14v-12h-14zM-7 -116h14v-12h-14zM16 -116h14v-12h-14z',
  bishop: outline([...FOOT, [12, 70], [11, 80], [23, 86], [13, 92], [22, 106], [21, 122], [11, 140], [5, 147], [7, 153], [4, 159]]),
  queen: outline([...FOOT, [13, 80], [13, 96], [24, 102], [14, 108], [20, 128], [31, 148], [22, 146], [17, 156], [10, 150], [5, 164]]),
  king: outline([...FOOT, [14, 82], [14, 98], [26, 104], [15, 110], [22, 130], [27, 146], [14, 152], [6, 155]]) + 'M-5 -152h10v10h0v-18h9v-9h-9v-9h-10v9h-9v9h9z',
  knight:
    'M-36 0C-38 -8 -33 -14 -30 -16L-26 -28C-22 -48 -8 -56 -6 -72C-14 -70 -24 -60 -32 -62C-40 -64 -42 -74 -36 -82L-18 -108C-14 -118 -6 -124 2 -124L6 -136L14 -122C32 -112 36 -84 32 -62C30 -48 24 -40 26 -28L30 -16C33 -14 38 -8 36 0Z',
  meeple:
    'M-14 0C-28 2 -40 1 -42 -6C-40 -20 -26 -32 -24 -42C-34 -42 -50 -46 -50 -58C-48 -70 -28 -74 -19 -78C-24 -100 -14 -112 0 -112C14 -112 24 -100 19 -78C28 -74 48 -70 50 -58C50 -46 34 -42 24 -42C26 -32 40 -20 42 -6C40 1 28 2 14 0C10 -8 6 -14 0 -14C-6 -14 -10 -8 -14 0Z',
} as const

export type PieceKind = keyof typeof PATHS

/** A standing piece, with its long shadow lying to the right. */
export function Piece({ kind, tone = 'cream', shadow = 'rgb(27 32 80 / 0.24)', ...place }: Place & { kind: PieceKind }) {
  const id = useId()
  const colours = TONES[tone]
  const d = PATHS[kind]
  return (
    <g transform={placed(place)}>
      {shadow && <path d={d} fill={shadow} transform="translate(10 -2) matrix(0.9 0 -1.15 0.3 0 0)" />}
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={colours.shade} />
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={colours.lit} transform="translate(-13 0)" />
        {kind === 'knight' && <circle cx="-12" cy="-92" r="4.5" fill={colours.shade} />}
      </g>
    </g>
  )
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.26, 0.26], [0.74, 0.74]],
  3: [[0.24, 0.24], [0.5, 0.5], [0.76, 0.76]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]],
}

/** A die seen from its corner. Faces are sharp by rule; the body is not. */
export function Die({ tone = 'cream', pips = 'var(--color-ink)', faces = [5, 3, 2], shadow = 'rgb(27 32 80 / 0.24)', ...place }: Place & { pips?: string; faces?: [number, number, number] }) {
  const { lit, shade } = TONES[tone]
  /* Each face is a unit square put through its own matrix. */
  const sides = [
    { m: 'matrix(44 22 -44 22 0 -100)', fill: lit, n: faces[0] },
    { m: 'matrix(44 22 0 50 -44 -78)', fill: lit, n: faces[1], dim: 0.1 },
    { m: 'matrix(44 -22 0 50 0 -56)', fill: shade, n: faces[2] },
  ]
  return (
    <g transform={placed(place)}>
      {shadow && <path d="M0 -6L44 -28L128 -52L92 -78L40 -78Z" fill={shadow} />}
      <path d="M0 -100L44 -78V-28L0 -6L-44 -28V-78Z" fill={shade} stroke={shade} strokeWidth="9" strokeLinejoin="round" />
      <path d="M0 -100L44 -78L0 -56V-6L-44 -28V-78Z" fill={lit} stroke={lit} strokeWidth="9" strokeLinejoin="round" />
      <path d="M0 -56V-6L44 -28V-78Z" fill={shade} />
      {sides.map(({ m, n, dim }) => (
        <g key={m} transform={m}>
          {dim && <rect width="1" height="1" fill={shade} opacity={0.35} />}
          {PIPS[n]!.map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="0.098" fill={pips} />
          ))}
        </g>
      ))}
    </g>
  )
}

/** A domino lying flat, thick enough to pick up. */
export function Domino({ tone = 'cream', pips = 'var(--color-ink)', ends = [3, 5], shadow = 'rgb(27 32 80 / 0.24)', ...place }: Place & { pips?: string; ends?: [number, number] }) {
  const { lit, shade } = TONES[tone]
  return (
    <g transform={placed(place)}>
      {shadow && <rect x="-30" y="-58" width="72" height="136" rx="12" fill={shadow} />}
      <rect x="-32" y="-60" width="64" height="130" rx="11" fill={shade} />
      <rect x="-32" y="-64" width="64" height="126" rx="11" fill={lit} />
      <path d="M-22 -1H22" stroke={shade} strokeWidth="4" strokeLinecap="round" />
      {ends.map((n, i) => PIPS[n]!.map(([x, y]) => <circle key={`${i}${x}${y}`} cx={-27 + x * 54} cy={(i ? 5 : -59) + y * 52} r="5" fill={pips} />))}
    </g>
  )
}

export const SUITS = {
  spade: 'M0 -20C5 -10 18 -4 18 7C18 16 8 18 3 12C3 17 5 20 8 22H-8C-5 20 -3 17 -3 12C-8 18 -18 16 -18 7C-18 -4 -5 -10 0 -20Z',
  heart: 'M0 20C-6 11 -20 4 -20 -8C-20 -20 -5 -22 0 -11C5 -22 20 -20 20 -8C20 4 6 11 0 20Z',
  club: 'M-3 8C-8 15 -19 12 -19 3C-19 -5 -12 -8 -8 -6C-12 -12 -8 -21 0 -21C8 -21 12 -12 8 -6C12 -8 19 -5 19 3C19 12 8 15 3 8C3 14 5 18 8 20H-8C-5 18 -3 14 -3 8Z',
  diamond: 'M0 -22C4 -12 9 -6 16 0C9 6 4 12 0 22C-4 12 -9 6 -16 0C-9 -6 -4 -12 0 -22Z',
} as const

export function Card({ tone = 'cream', suit = 'spade', mark = 'var(--color-cobalt)', shadow = 'rgb(27 32 80 / 0.24)', ...place }: Place & { suit?: keyof typeof SUITS; mark?: string }) {
  const { lit, shade } = TONES[tone]
  return (
    <g transform={placed(place)}>
      {shadow && <rect x="-40" y="-60" width="100" height="140" rx="12" fill={shadow} />}
      <rect x="-50" y="-70" width="100" height="140" rx="12" fill={shade} />
      <rect x="-50" y="-70" width="96" height="136" rx="11" fill={lit} />
      <path d={SUITS[suit]} fill={mark} transform="translate(-2 -2) scale(1.45)" />
      <path d={SUITS[suit]} fill={mark} transform="translate(-33 -50) scale(0.5)" />
      <path d={SUITS[suit]} fill={mark} transform="translate(29 46) rotate(180) scale(0.5)" />
    </g>
  )
}

/** A flat counter from a draughts set. */
export function Counter({ tone = 'teal', shadow = 'rgb(27 32 80 / 0.24)', stack = 1, ...place }: Place & { stack?: number }) {
  const { lit, shade } = TONES[tone]
  return (
    <g transform={placed(place)}>
      {shadow && <ellipse cx="22" cy="-6" rx="48" ry="20" fill={shadow} />}
      {Array.from({ length: stack }, (_, i) => (
        <g key={i} transform={`translate(${i % 2 ? 2 : 0} ${-i * 15})`}>
          <path d="M-40 -20V-8A40 18 0 0 0 40 -8V-20Z" fill={shade} />
          <ellipse cy="-20" rx="40" ry="18" fill={lit} />
          <ellipse cy="-20" rx="26" ry="11" fill="none" stroke={shade} strokeWidth="4" />
        </g>
      ))}
    </g>
  )
}

/**
 * Rolling fields of checks: the ground COVEN's world stands on.
 *
 * Rows of quilted squares in rough perspective, pushed up and down by a slow
 * wave. Two paths per field however many squares it has, so a whole landscape
 * is a handful of elements.
 */
export function quilt({ width, height, top, columns = 15, rows = 8, wave = 34, phase = 0, puff = 0.2 }: { width: number; height: number; top: number; columns?: number; rows?: number; wave?: number; phase?: number; puff?: number }) {
  const point = (c: number, r: number): [number, number] => {
    const u = c / columns
    const near = (r / rows) ** 1.75
    const swell = Math.sin(u * 5.2 + phase + near * 0.8) * wave + Math.sin(u * 2.1 - phase * 0.7) * wave * 0.8
    const x = width / 2 + (u - 0.5) * width * (1.05 + near * 1.15) + Math.sin(phase + near * 2) * 26
    return [x, top + near * (height - top) * 1.12 + swell * (1 - near * 0.5)]
  }
  const paths = ['', '']
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const [a, b, d, e] = [point(c, r), point(c + 1, r), point(c + 1, r + 1), point(c, r + 1)]
      const lift = (d[0] - e[0]) * puff * 0.5
      const mid = (p: readonly [number, number], q: readonly [number, number], up: number) => `Q${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2 - up).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`
      paths[(r + c) % 2] += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}${mid(a, b, lift)}L${d[0].toFixed(1)} ${(d[1] + 1).toFixed(1)}${mid(d, e, lift - 1)}Z`
    }
  }
  return paths as [string, string]
}

export type Field = { top: number; lit: string; dark: string; wave?: number; phase?: number; columns?: number; rows?: number }

export function Hills({ width = 1440, height = 620, fields, children, ...rest }: { width?: number; height?: number; fields: Field[]; children?: ReactNode } & Omit<SVGProps<SVGSVGElement>, 'fields'>) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMax slice" aria-hidden {...rest}>
      {fields.map(({ lit, dark, ...field }, i) => {
        const [one, two] = quilt({ width, height, ...field })
        return (
          <g key={i}>
            {/* Outlined in their own colour, or hairlines show where two meet. */}
            <path d={one} fill={lit} stroke={lit} strokeWidth="1.4" />
            <path d={two} fill={dark} stroke={dark} strokeWidth="0.7" />
          </g>
        )
      })}
      {children}
    </svg>
  )
}

/** Printed-paper texture, laid over flat colour. Barely there, and never on text. */
export function Grain({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`grain pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-soft-light ${className}`} />
}
