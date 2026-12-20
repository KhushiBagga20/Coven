import { memo, type ReactElement } from 'react'

import { hashOf } from '@/features/avatar/codec'
import { cn } from '@/lib/utils'
import { Card, Counter, Die, Piece, quilt, TONES, type ToneName } from './Pieces'

/**
 * What a space looks like.
 *
 * The kind of space picks the picture, and its id picks one of three
 * colourings, so two friend groups are recognisably siblings and never twins.
 * Nobody has to upload a banner for their space to have a face.
 */
type Look = { ground: string; type: string; a: ToneName; b: ToneName; c: ToneName }

const KINDS: Record<string, { name: string; line: string; looks: [Look, Look, Look]; art: (look: Look) => ReactElement }> = {
  friends: {
    name: 'Friends',
    line: 'The usual suspects',
    looks: [
      { ground: 'var(--color-butter)', type: 'var(--color-ink)', a: 'cobalt', b: 'cream', c: 'teal' },
      { ground: 'var(--color-lilac)', type: 'var(--color-ink)', a: 'plum', b: 'butter', c: 'peri' },
      { ground: 'var(--color-mint)', type: 'var(--color-ink)', a: 'lagoon', b: 'cream', c: 'butter' },
    ],
    /* One big round table with everybody's things on it. */
    art: ({ a, b, c }) => (
      <>
        <ellipse cx="256" cy="316" rx="262" ry="170" fill="rgb(27 32 80 / 0.2)" />
        <ellipse cx="226" cy="300" rx="262" ry="172" fill={TONES[a].shade} />
        <ellipse cx="226" cy="284" rx="262" ry="172" fill={TONES[a].lit} />
        <Card x={120} y={236} scale={0.72} turn={-24} tone={b} suit="heart" mark={TONES[a].lit} />
        <Card x={176} y={222} scale={0.72} turn={-4} tone={b} suit="club" mark={TONES[a].shade} />
        <Counter x={318} y={252} tone={c} stack={4} scale={0.85} />
        <Die x={232} y={372} tone={b} scale={0.8} faces={[5, 1, 4]} />
        <Piece kind="pawn" x={374} y={330} tone={b} scale={0.9} />
        <Piece kind="pawn" x={86} y={346} tone={c} scale={0.9} />
      </>
    ),
  },
  couple: {
    name: 'Couple',
    line: 'Table for two',
    looks: [
      { ground: 'var(--color-lavender)', type: 'var(--color-ink)', a: 'plum', b: 'butter', c: 'cream' },
      { ground: 'var(--color-powder)', type: 'var(--color-ink)', a: 'cobalt', b: 'rose', c: 'cream' },
      { ground: 'var(--color-plum)', type: 'var(--color-paper)', a: 'lilac', b: 'butter', c: 'rose' },
    ],
    art: ({ a, b, c }) => (
      <>
        <Boards a={TONES[c].lit} b={TONES[a].shade} top={300} />
        <Piece kind="king" x={168} y={392} tone={a} scale={1.75} turn={5} />
        <Piece kind="queen" x={268} y={396} tone={b} scale={1.62} turn={-6} />
      </>
    ),
  },
  study: {
    name: 'Study group',
    line: 'Heads down, together',
    looks: [
      { ground: 'var(--color-lagoon)', type: 'var(--color-paper)', a: 'butter', b: 'mint', c: 'cream' },
      { ground: 'var(--color-pistachio)', type: 'var(--color-ink)', a: 'lagoon', b: 'cobalt', c: 'cream' },
      { ground: 'var(--color-cobalt)', type: 'var(--color-paper)', a: 'butter', b: 'lilac', c: 'cream' },
    ],
    /* A lamp, its light, and a pile of reading. */
    art: ({ a, b, c }) => (
      <>
        <path d="M226 96L-6 460H458Z" fill={TONES[a].lit} opacity="0.24" />
        <path d="M226 -500V52" stroke={TONES[c].shade} strokeWidth="6" opacity="0.45" />
        <path d="M150 112C150 70 184 48 226 48S302 70 302 112Z" fill={TONES[a].lit} />
        <path d="M240 49C280 54 302 76 302 112H256C258 84 252 62 240 49Z" fill={TONES[a].shade} />
        {([[b, 356, 250, -3], [a, 314, 214, 4], [c, 274, 226, -5], [b, 236, 178, 6]] as const).map(([tone, y, w, turn], i) => (
          <g key={i} transform={`translate(220 ${y}) rotate(${turn})`}>
            <rect x={-w / 2} y="-20" width={w} height="40" rx="9" fill={TONES[tone].lit} />
            <path d={`M${w / 2 - 46} -20h37q9 0 9 9v22q0 9 -9 9h-37z`} fill={TONES[c].lit} />
            <path d={`M${-w / 2 + 22} -20v40`} stroke={TONES[tone].shade} strokeWidth="9" />
          </g>
        ))}
        <Piece kind="pawn" x={214} y={220} tone={c} scale={0.7} shadow={false} />
      </>
    ),
  },
  family: {
    name: 'Family',
    line: 'Everyone under one roof',
    looks: [
      { ground: 'var(--color-teal)', type: 'var(--color-ink)', a: 'cream', b: 'cobalt', c: 'butter' },
      { ground: 'var(--color-rose)', type: 'var(--color-ink)', a: 'cream', b: 'plum', c: 'butter' },
      { ground: 'var(--color-peri)', type: 'var(--color-ink)', a: 'cream', b: 'plum', c: 'mint' },
    ],
    art: ({ a, b, c }) => (
      <>
        <Field a={TONES[a].lit} b={TONES[b].lit} top={296} phase={1.2} />
        <g transform="translate(250 330)">
          <path d="M60 -6L210 -52L150 -84L40 -84Z" fill="rgb(27 32 80 / 0.24)" />
          <path d="M-90 -88L6 -60V10L-90 -20Z" fill={TONES[c].lit} />
          <path d="M6 -60L80 -96V-28L6 10Z" fill={TONES[c].shade} />
          <path d="M-104 -86L-26 -160L22 -54Z" fill={TONES[b].lit} stroke={TONES[b].lit} strokeWidth="9" strokeLinejoin="round" />
          <path d="M-26 -160L50 -176L96 -98L22 -54Z" fill={TONES[b].shade} stroke={TONES[b].shade} strokeWidth="9" strokeLinejoin="round" />
          <path d="M-58 -34V-70q12 -12 24 2v42z" fill={TONES[b].shade} />
        </g>
        <Piece kind="meeple" x={112} y={392} tone={b} scale={0.86} />
        <Piece kind="meeple" x={196} y={404} tone={a} scale={0.6} />
        <Piece kind="meeple" x={352} y={398} tone={c} scale={0.78} />
      </>
    ),
  },
  team: {
    name: 'Project team',
    line: 'Building something',
    looks: [
      { ground: 'var(--color-peri)', type: 'var(--color-ink)', a: 'cobalt', b: 'butter', c: 'cream' },
      { ground: 'var(--color-mint)', type: 'var(--color-ink)', a: 'teal', b: 'plum', c: 'cream' },
      { ground: 'var(--color-ink)', type: 'var(--color-paper)', a: 'peri', b: 'butter', c: 'mint' },
    ],
    /* Dominoes stood on end, each one's turn coming. */
    art: ({ a, b, c }) => (
      <>
        {([[74, 388, c, 34], [140, 366, b, 22], [206, 342, a, 12], [272, 316, c, 5], [338, 290, b, 0], [404, 264, a, 0]] as const).map(([x, y, tone, turn], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <path d="M14 0L128 -44L128 -74L30 -56Z" fill="rgb(27 32 80 / 0.22)" />
            <path d="M18 -142L36 -152V-12L18 0Z" fill={TONES[tone].shade} stroke={TONES[tone].shade} strokeWidth="6" strokeLinejoin="round" />
            <rect x="-34" y="-142" width="54" height="142" rx="9" fill={TONES[tone].lit} />
            <path d="M-26 -71H12" stroke={TONES[tone].shade} strokeWidth="4" strokeLinecap="round" />
            {Array.from({ length: (i % 3) + 1 }, (_, p) => <circle key={p} cx={-21 + p * 14} cy={-120 + p * 16} r="5.5" fill="var(--color-ink)" />)}
            {Array.from({ length: ((i + 1) % 3) + 1 }, (_, p) => <circle key={p} cx={-21 + p * 14} cy={-50 + p * 16} r="5.5" fill="var(--color-ink)" />)}
          </g>
        ))}
      </>
    ),
  },
  gaming: {
    name: 'Gaming crew',
    line: 'One more round',
    looks: [
      { ground: 'var(--color-cobalt)', type: 'var(--color-paper)', a: 'butter', b: 'mint', c: 'rose' },
      { ground: 'var(--color-plum)', type: 'var(--color-paper)', a: 'mint', b: 'butter', c: 'peri' },
      { ground: 'var(--color-butter)', type: 'var(--color-ink)', a: 'plum', b: 'teal', c: 'cobalt' },
    ],
    art: ({ a, b, c }) => (
      <>
        <Boards a={TONES[b].lit} b={TONES[b].shade} top={262} />
        <Die x={166} y={392} scale={1.75} tone={a} faces={[6, 4, 2]} />
        <Die x={330} y={322} scale={1.05} tone={c} faces={[3, 5, 1]} turn={-12} />
        <Piece kind="rook" x={404} y={420} tone={a} scale={1.1} />
      </>
    ),
  },
  creator: {
    name: 'Creator space',
    line: 'A stage and a front row',
    looks: [
      { ground: 'var(--color-ink)', type: 'var(--color-paper)', a: 'plum', b: 'butter', c: 'lilac' },
      { ground: 'var(--color-rose)', type: 'var(--color-ink)', a: 'cobalt', b: 'cream', c: 'plum' },
      { ground: 'var(--color-lagoon)', type: 'var(--color-paper)', a: 'teal', b: 'butter', c: 'mint' },
    ],
    /* Curtains, a spotlight, a knight with something to say. */
    art: ({ a, b, c }) => (
      <>
        <path d="M120 40L340 40L420 360H60Z" fill={TONES[b].lit} opacity="0.22" />
        <ellipse cx="236" cy="366" rx="176" ry="44" fill={TONES[b].shade} />
        <ellipse cx="236" cy="354" rx="176" ry="44" fill={TONES[b].lit} />
        <Piece kind="knight" x={232} y={360} tone={c} scale={1.65} />
        {([1, -1] as const).map((s) => (
          <g key={s} transform={`translate(${s === 1 ? 0 : 450} 0) scale(${s} 1)`}>
            <path d="M0 0H150C150 110 96 190 74 270C64 320 78 380 84 420H0Z" fill={TONES[a].lit} />
            <path d="M58 0H92C92 116 50 190 34 280C28 330 36 380 40 420H14C8 300 60 180 58 0Z" fill={TONES[a].shade} />
            <path d="M128 0H150C150 110 96 190 74 270C70 290 70 320 73 350C50 250 128 130 128 0Z" fill={TONES[a].shade} />
          </g>
        ))}
        {[70, 160, 250, 340].map((x, i) => <Piece key={x} kind="pawn" x={x + 20} y={452} tone={i % 2 ? c : b} scale={0.72} shadow={false} />)}
      </>
    ),
  },
}

/** A chessboard running away from you. */
function Boards({ a, b, top }: { a: string; b: string; top: number }) {
  let d = ''
  const at = (c: number, r: number) => {
    const z = (r / 5) ** 1.5
    return `${(225 + (c - 4) * (58 + z * 62) + z * -20).toFixed(1)} ${(top + z * 190).toFixed(1)}`
  }
  for (let r = 0; r < 5; r += 1) for (let c = -8; c < 16; c += 1) if ((r + c + 8) % 2) d += `M${at(c, r)}L${at(c + 1, r)}L${at(c + 1, r + 1)}L${at(c, r + 1)}Z`
  return (
    <>
      <path d={`M${at(-8, 0)}L${at(16, 0)}L${at(16, 5)}L${at(-8, 5)}Z`} fill={a} />
      <path d={d} fill={b} />
    </>
  )
}

function Field({ a, b, top, phase }: { a: string; b: string; top: number; phase: number }) {
  /* Far wider than the picture, so it still reaches the edges of a wide tile. */
  const [one, two] = quilt({ width: 1150, height: 450, top, columns: 21, rows: 5, wave: 18, phase })
  return (
    <g transform="translate(-350 0)">
      <path d={one} fill={a} />
      <path d={two} fill={b} />
    </g>
  )
}

export const SPACE_KINDS = Object.entries(KINDS).map(([value, kind]) => ({ value, label: kind.name, line: kind.line }))

export function spaceLook(type: string, id: string) {
  const kind = KINDS[type] ?? KINDS.friends!
  return { name: kind.name, line: kind.line, ...kind.looks[hashOf(id) % 3]! }
}

export const SpaceArt = memo(function SpaceArt({ type, id, className }: { type: string; id: string; className?: string }) {
  const kind = KINDS[type] ?? KINDS.friends!
  return (
    <svg viewBox="0 0 450 450" preserveAspectRatio="xMidYMax meet" aria-hidden className={cn('overflow-visible', className)}>
      {kind.art(spaceLook(type, id))}
    </svg>
  )
})
