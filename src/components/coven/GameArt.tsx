import { memo, type ReactElement } from 'react'

import { cn } from '@/lib/utils'
import type { GameId } from './games'
import { Card, Counter, Die, Domino, Piece, quilt, SUITS, TONES } from './Pieces'

const INK = 'var(--color-ink)'
const PAPER = 'var(--color-paper)'

function floor(a: string, b: string, top: number, lean = 0) {
  let d = ''
  const at = (c: number, r: number) => {
    const z = (r / 6) ** 1.6
    return `${(300 + (c - 6) * (70 + z * 60) + lean * z).toFixed(0)} ${(top + z * (640 - top)).toFixed(0)}`
  }
  for (let r = 0; r < 6; r += 1) for (let c = -14; c < 14; c += 1) if ((r + c + 14) % 2) d += `M${at(c, r)}L${at(c + 1, r)}L${at(c + 1, r + 1)}L${at(c, r + 1)}Z`
  return (
    <>
      <path d={`M-1400 ${top}H1000V700H-1400Z`} fill={a} />
      <path d={d} fill={b} />
    </>
  )
}

/** Each game's poster picture. */
const ART: Record<GameId, () => ReactElement> = {
  /* A lamp over a table, and everyone who could have done it. */
  mafia: () => (
    <>
      {floor('#2a6a74', '#174a55', 392, 90)}
      <path d="M318 132L70 600H590Z" fill="var(--color-butter)" opacity="0.2" />
      <ellipse cx="330" cy="520" rx="236" ry="62" fill="var(--color-butter)" opacity="0.9" />
      <path d="M318 -20V74" stroke={INK} strokeWidth="8" />
      <path d="M226 142C226 92 266 66 318 66S410 92 410 142Z" fill="#2f3872" />
      <path d="M334 67C382 72 410 100 410 142H356C358 108 350 82 334 67Z" fill={INK} />
      <Piece kind="pawn" x={196} y={506} tone="ink" scale={1.1} shadow="rgb(27 32 80 / 0.55)" />
      <Piece kind="bishop" x={276} y={540} tone="ink" scale={1.35} shadow="rgb(27 32 80 / 0.55)" />
      <Piece kind="pawn" x={450} y={500} tone="ink" scale={1.1} shadow="rgb(27 32 80 / 0.55)" />
      <Piece kind="rook" x={392} y={546} tone="rose" scale={1.3} shadow="rgb(27 32 80 / 0.55)" />
      {/* The hat. */}
      <g transform="translate(276 336) rotate(-7)">
        <path d="M-40 -6C-34 -50 -20 -56 0 -46C20 -56 36 -48 40 -6Z" fill="#6b4187" />
        <path d="M10 -51C28 -52 37 -40 40 -6H18C20 -24 18 -40 10 -51Z" fill="var(--color-plum)" />
        <ellipse cy="-4" rx="66" ry="13" fill="#6b4187" />
        <path d="M-40 -16Q0 -4 40 -16V-6Q0 6 -40 -6Z" fill="var(--color-butter)" />
      </g>
    </>
  ),
  geo: () => {
    const far = quilt({ width: 600, height: 640, top: 330, columns: 12, rows: 6, wave: 34, phase: 0.6 })
    const near = quilt({ width: 600, height: 700, top: 452, columns: 9, rows: 5, wave: 40, phase: 3.4 })
    return (
      <>
        <circle cx="452" cy="196" r="56" fill="var(--color-butter)" />
        <path d={far[0]} fill="var(--color-mint)" />
        <path d={far[1]} fill="var(--color-teal)" />
        <g transform="translate(176 398)">
          <path d="M44 0L170 -40L120 -62L34 -56Z" fill="rgb(27 32 80 / 0.2)" />
          <path d="M-58 -58L4 -40V10L-58 -12Z" fill={PAPER} />
          <path d="M4 -40L56 -64V-16L4 10Z" fill="var(--color-cream-deep)" />
          <path d="M-68 -56L-18 -106L14 -36Z" fill="#6b4187" stroke="#6b4187" strokeWidth="7" strokeLinejoin="round" />
          <path d="M-18 -106L34 -116L66 -62L14 -36Z" fill="var(--color-plum)" stroke="var(--color-plum)" strokeWidth="7" strokeLinejoin="round" />
        </g>
        <path d={near[0]} fill="var(--color-cobalt)" />
        <path d={near[1]} fill="var(--color-peri)" />
        {/* The pin, the size of a tower, because it is the point. */}
        <g transform="translate(372 560)">
          <path d="M0 0L196 -66L250 -120L176 -118Z" fill="rgb(27 32 80 / 0.28)" />
          <path d="M0 0C-18 -72 -84 -112 -84 -186A84 84 0 0 1 84 -186C84 -112 18 -72 0 0Z" fill="#c9799c" />
          <path d="M-6 -22C-26 -78 -84 -116 -84 -186A84 84 0 0 1 30 -264C62 -190 30 -100 -6 -22Z" fill="var(--color-rose)" />
          <circle cy="-188" r="32" fill={PAPER} />
        </g>
      </>
    )
  },
  draw: () => (
    <>
      <path d="M-20 520C120 400 180 620 300 500S420 300 330 290S220 420 380 450S600 380 660 300" fill="none" stroke="var(--color-cobalt)" strokeWidth="30" strokeLinecap="round" />
      <g transform="translate(318 486) rotate(38)">
        <path d="M60 -10L240 40L250 -20L60 -90Z" fill="rgb(27 32 80 / 0.16)" />
        <path d="M0 0L-40 -84H40Z" fill={PAPER} />
        <path d="M0 0L-13 -28H13Z" fill={INK} />
        <path d="M-40 -84V-360H40V-84Q26 -66 13 -84Q0 -66 -13 -84Q-27 -66 -40 -84Z" fill="var(--color-teal)" />
        <path d="M13 -360H40V-84Q26 -66 13 -84Z" fill="var(--color-teal-deep)" />
        <path d="M-40 -392H40V-360H-40Z" fill="var(--color-cream-deep)" />
        <path d="M-40 -392V-420Q-40 -446 0 -446T40 -420V-392Z" fill="var(--color-rose)" />
      </g>
      <Counter x={112} y={608} tone="cobalt" scale={1.1} />
    </>
  ),
  trivia: () => (
    <>
      <text x="300" y="560" textAnchor="middle" fontFamily="var(--font-poster)" fontSize="560" fill="var(--color-cobalt-deep)" transform="translate(22 10)">?</text>
      <text x="300" y="560" textAnchor="middle" fontFamily="var(--font-poster)" fontSize="560" fill="var(--color-mint)">?</text>
      <Die x={470} y={590} scale={1.35} tone="butter" faces={[4, 2, 6]} />
      <Domino x={120} y={500} scale={1.2} turn={-28} tone="cream" ends={[1, 4]} />
      <Piece kind="pawn" x={130} y={240} tone="rose" scale={0.95} turn={-16} shadow={false} />
    </>
  ),
  songquiz: () => (
    <>
      <ellipse cx="352" cy="452" rx="262" ry="232" fill="rgb(27 32 80 / 0.2)" />
      <circle cx="314" cy="428" r="244" fill={INK} />
      {[214, 184, 154, 124].map((r) => <circle key={r} cx="314" cy="428" r={r} fill="none" stroke="#39437f" strokeWidth="5" />)}
      <path d="M314 428L102 308A244 244 0 0 1 196 214Z" fill="#4a5596" opacity="0.6" />
      <path d="M314 428L526 548A244 244 0 0 1 432 642Z" fill="#4a5596" opacity="0.6" />
      <circle cx="314" cy="428" r="88" fill="var(--color-butter)" />
      <path d="M314 340A88 88 0 0 1 314 516Z" fill="var(--color-butter-deep)" />
      <circle cx="314" cy="428" r="13" fill={INK} />
      {/* A knight for a tonearm. */}
      <g transform="translate(520 232) rotate(24)">
        <path d="M0 0V150L-40 218" fill="none" stroke="var(--color-paper)" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="-62" y="206" width="38" height="50" rx="9" fill="#6b4187" transform="rotate(26 -42 230)" />
      </g>
      <Piece kind="knight" x={516} y={252} tone="teal" scale={1.15} />
    </>
  ),
  /* A bottle, spun. The ring of cards is everyone waiting to see. */
  truthdare: () => (
    <>
      <ellipse cx="300" cy="430" rx="284" ry="216" fill="var(--color-plum-deep)" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2
        return <Card key={i} x={300 + Math.cos(a) * 226} y={430 + Math.sin(a) * 166} turn={(a * 180) / Math.PI + 90} scale={0.62} suit={(['heart', 'spade', 'diamond', 'club'] as const)[i % 4]} mark={i % 2 ? 'var(--color-cobalt)' : '#c9517f'} tone={i % 3 ? 'cream' : 'lilac'} />
      })}
      <g transform="translate(300 430) rotate(58)">
        <path d="M-34 110V-18C-34 -54 -14 -60 -14 -90V-140H30V-90C30 -60 50 -54 50 -18V110Q50 128 34 128H-18Q-34 128 -34 110Z" fill="rgb(20 12 34 / 0.5)" transform="translate(16 -14)" />
        <path d="M-42 110V-18C-42 -54 -16 -60 -16 -90V-146H16V-90C16 -60 42 -54 42 -18V110Q42 128 26 128H-26Q-42 128 -42 110Z" fill="var(--color-teal)" />
        <path d="M8 -146H16V-90C16 -60 42 -54 42 -18V110Q42 128 26 128H8C26 70 22 -20 2 -66Z" fill="var(--color-teal-deep)" />
        <rect x="-20" y="-160" width="40" height="22" rx="6" fill="var(--color-butter)" />
        <rect x="-42" y="14" width="84" height="64" fill="var(--color-rose)" />
        <path d={SUITS.heart} fill="var(--color-plum)" transform="translate(0 46)" />
      </g>
    </>
  ),
  knowme: () => (
    <>
      {([[1, TONES.lagoon, 'var(--color-butter)'], [-1, TONES.plum, 'var(--color-rose)']] as const).map(([s, tone, thought], i) => (
        <g key={i} transform={`translate(${i ? 620 : -20} 120) scale(${s} 1)`}>
          <path d="M0 560C0 470 20 440 54 420C10 380 -10 320 6 250C22 176 90 140 160 150C222 158 258 204 256 258L288 318Q292 328 280 332L264 336L266 360Q266 368 258 372L264 386Q262 420 214 416L196 414L204 462C240 474 258 500 262 560Z" fill={tone.lit} />
          <path d="M0 560C0 470 20 440 54 420C10 380 -10 320 6 250C10 232 18 216 28 202C20 300 70 390 120 430C110 470 96 520 96 560Z" fill={tone.shade} />
          <path d="M60 262a62 62 0 1 1 124 0a62 62 0 1 1 -124 0" fill={thought} />
        </g>
      ))}
      <path d={SUITS.heart} fill="var(--color-lagoon)" transform="translate(102 386) scale(1.6)" />
      <text x="500" y="424" textAnchor="middle" fontFamily="var(--font-poster)" fontSize="104" fill="var(--color-plum)">?</text>
    </>
  ),
  penfight: () => (
    <>
      <g transform="translate(300 420) rotate(-16)">
        <path d="M-330 -170H360V260H-330Z" fill="rgb(27 32 80 / 0.2)" transform="translate(26 30)" />
        <path d="M-330 -170H360V260H-330Z" fill="var(--color-butter-deep)" />
        <path d="M-330 -186H360V236H-330Z" fill="var(--color-butter)" />
        <path d="M-330 -120H360M-330 -20H360M-330 80H360M-330 180H360" stroke="var(--color-butter-deep)" strokeWidth="5" opacity="0.6" />
      </g>
      {([[230, 470, 52, 'var(--color-cobalt)', 'var(--color-cobalt-deep)'], [396, 410, -34, '#c9517f', '#8e3157']] as const).map(([x, y, turn, lit, shade]) => (
        <g key={turn} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <rect x="-12" y="-170" width="44" height="330" rx="18" fill="rgb(27 32 80 / 0.22)" transform="translate(18 14)" />
          <path d="M-21 120L0 190L21 120Z" fill={PAPER} />
          <path d="M-7 168L0 190L7 168Z" fill={INK} />
          <rect x="-21" y="-60" width="42" height="184" rx="6" fill={PAPER} />
          <rect x="5" y="-60" width="16" height="184" rx="4" fill="var(--color-cream-deep)" />
          <rect x="-24" y="-176" width="48" height="150" rx="16" fill={lit} />
          <path d="M6 -176H10Q24 -176 24 -160V-42Q24 -26 10 -26H6Z" fill={shade} />
          <rect x="-34" y="-160" width="11" height="96" rx="5" fill={shade} />
        </g>
      ))}
      <path d="M322 372l12 -42M352 386l38 -22M300 356l-18 -34" stroke={PAPER} strokeWidth="11" strokeLinecap="round" />
    </>
  ),
  wordle: () => (
    <>
      {([
        ['C', 96, 260, 'ink', -5], ['O', 204, 252, 'butter', 3], ['V', 312, 262, 'ink', -2], ['E', 420, 250, 'teal', 5], ['N', 526, 264, 'ink', -4],
        ['T', 102, 372, 'teal', 4], ['A', 208, 366, 'ink', -3], ['B', 316, 374, 'butter', 2], ['L', 424, 366, 'teal', -4], ['E', 530, 374, 'teal', 3],
        ['M', 110, 486, 'teal', -3], ['O', 214, 482, 'teal', 4], ['V', 322, 488, 'teal', -5], ['E', 428, 480, 'teal', 2], ['S', 534, 490, 'teal', -2],
      ] as const).map(([letter, x, y, tone, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <rect x="-34" y="-40" width="100" height="100" rx="18" fill="rgb(27 32 80 / 0.16)" />
          <rect x="-48" y="-46" width="96" height="104" rx="18" fill={TONES[tone].shade} />
          <rect x="-48" y="-52" width="96" height="98" rx="18" fill={TONES[tone].lit} />
          <text y="21" textAnchor="middle" fontFamily="var(--font-poster)" fontSize="62" fill={tone === 'butter' ? INK : PAPER}>{letter}</text>
        </g>
      ))}
      <Piece kind="pawn" x={470} y={630} tone="cobalt" scale={1.05} />
    </>
  ),
  fightkaro: () => (
    <>
      <path d="M300 420L-60 80L60 20L300 420L180 -20H330L300 420L470 0L590 60L300 420L700 200V340L300 420L700 520V700L300 420L420 720H180L300 420L-60 700V520L300 420L-60 340V200Z" fill="var(--color-lavender)" opacity="0.75" transform="translate(300 420) scale(3) translate(-300 -420)" />
      <path d="M-1400 560H640M-1400 606H640" stroke="var(--color-cobalt)" strokeWidth="14" />
      <path d="M-1400 510H640" stroke={PAPER} strokeWidth="14" />
      <Piece kind="rook" x={164} y={612} tone="cobalt" scale={2.1} turn={9} />
      <Piece kind="rook" x={440} y={612} tone="plum" scale={2.1} turn={-9} />
      {([[1, 254, 352, 'butter'], [-1, 350, 392, 'mint']] as const).map(([s, x, y, tone]) => (
        <g key={s} transform={`translate(${x} ${y}) scale(${s * 1.15} 1.15) rotate(-14)`}>
          <rect x="-84" y="-22" width="44" height="48" rx="10" fill={PAPER} />
          <path d="M-44 -38C-30 -62 40 -66 50 -18C58 18 34 44 -2 42C-26 42 -44 34 -46 24Z" fill={TONES[tone].shade} />
          <path d="M-44 -38C-30 -62 30 -64 40 -22C46 14 24 32 -6 32C-28 32 -44 30 -46 18Z" fill={TONES[tone].lit} />
          <path d="M-26 -6C-14 -18 10 -16 14 -4C16 8 0 14 -14 12" fill="none" stroke={TONES[tone].shade} strokeWidth="8" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
}

/** `wide` stands the picture on the right and lets its ground run out to the left. */
export const GameArt = memo(function GameArt({ id, className, wide = false }: { id: GameId; className?: string; wide?: boolean }) {
  return (
    <svg viewBox="0 0 600 640" preserveAspectRatio={wide ? 'xMaxYMax meet' : 'xMidYMax meet'} aria-hidden className={cn('overflow-visible', className)}>
      {ART[id]()}
    </svg>
  )
})
