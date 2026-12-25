import type { ReactNode } from 'react'

import type { GameId } from '@/components/coven/games'
import { BONE, mix, PRESS, RED } from '@/features/deck/inks'
import { Figure, PipShape } from '@/features/deck/pieces'
import { Prop } from '@/features/deck/props'

/*
 * What you do in each game, acted out by the pieces.
 *
 * Each scene is drawn at rest so it already explains itself standing still.
 * `wall.css` moves the parts: a little all the time, properly when the tile is
 * awake. Groups that move never carry a `transform` of their own, because the
 * animation would replace it; the placing is done by the group outside.
 */
const COAL = '#1b1616'
const WINE = '#6d0f1a'
const GOLD = '#f4b740'
const GOOD = '#5fba85'
const cut = { stroke: PRESS, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const letter = { textAnchor: 'middle' as const, fontWeight: 800, style: { fontFamily: 'var(--font-title)', fontStretch: '80%' } }

const at = (x: number, y: number, scale: number, art: ReactNode, turn = 0) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`}>{art}</g>
const tick = <path d="M-6 0l4 5 8-9" fill="none" stroke={BONE} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />

/** Bone on a dark field, and lit from the left like the rest of the deck. */
const pale = { light: BONE, shade: mix(BONE, RED, 0.36), line: PRESS }
const dark = { light: COAL, shade: '#3a302e', line: BONE }

function Mafia() {
  const shadow = { light: '#5a0b15', shade: '#4a0811', line: '#5a0b15' }
  const near = { light: PRESS, shade: '#241c1b', line: '#4a3e3c' }
  return (
    <>
      <g className="s-lamp"><path d="M130 -60 L10 262H250Z" fill={BONE} opacity="0.17" /><path d="M130 -60 L64 262H196Z" fill={BONE} opacity="0.14" /></g>
      {at(2, 118, 1.02, <Figure piece="rook" {...shadow} />)}
      {at(156, 118, 1.02, <Figure piece="bishop" {...shadow} />)}
      <g className="s-boss">
        {at(65, 62, 1.3, <Figure piece="king" {...near} />)}
        {at(151, 83, 1.3, <Prop name="hat" />)}
        <g className="s-eyes" fill={GOLD}><path d="M111 107l14 5-2 4-13-4ZM149 107l-14 5 2 4 13-4Z" /></g>
      </g>
      <g className="s-victim">{at(8, 158, 0.8, <Figure piece="pawn" {...pale} />)}</g>
      {at(172, 158, 0.8, <Figure piece="pawn" {...near} />)}
      <path d="M-400 256h1060v60H-400Z" fill="#8f0f1d" />
    </>
  )
}

function Trivia() {
  const cards = [[BONE, RED], [BONE, PRESS], [RED, BONE], ['#2c2423', BONE]] as const
  return (
    <>
      <path d="M52 9h156" stroke="#3a302e" strokeWidth="6" strokeLinecap="round" />
      <path d="M52 9h156" stroke={RED} strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray="100" className="s-time" />
      {cards.map(([stock, ink], i) => (
        <g key={i} className={i === 1 ? 's-right' : 's-wrong'} style={{ animationDelay: `${i * 90}ms` }}>
          <rect x={35 + i * 49} y="34" width="43" height="60" rx="7" fill={stock} stroke={i === 3 ? '#5c5452' : 'none'} strokeWidth="1.5" />
          <path d={`M${46 + i * 49} 58h21M${46 + i * 49} 70h${[13, 17, 9, 15][i]}`} stroke={ink} strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
      <g className="s-tick"><g transform="translate(125 34)"><circle r="12" fill={GOOD} />{tick}</g></g>
    </>
  )
}

function Draw() {
  return (
    <>
      <g transform="rotate(-3 118 62)">
        <rect x="64" y="4" width="112" height="112" rx="8" fill="#fffaf1" stroke={PRESS} strokeWidth="3" />
        <path d="M88 96 80 44 101 66 120 30 139 66 160 44 152 96Z" fill="none" stroke={RED} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" pathLength="100" className="s-line" />
        <g className="s-pencil"><g transform="rotate(38) scale(0.8) translate(0 -42)"><path d="M-8 -44h16v64H-8Z" fill="#e9a83a" {...cut} /><path d="M-8 20h16L0 42Z" fill={BONE} {...cut} /><path d="M-3 33h6l-3 9Z" fill={PRESS} /><path d="M-8 -44h16v10H-8Z" fill={RED} {...cut} /></g></g>
      </g>
      <g className="s-guess1"><path d="M8 42h46a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7H28l-9 9V70H8a7 7 0 0 1-7-7V49a7 7 0 0 1 7-7Z" fill={COAL} /><text x="31" y="62" fontSize="17" fill={BONE} {...letter}>A cat?</text></g>
      <g className="s-guess2"><path d="M192 56h56a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7h-10v9l-9-9h-37a7 7 0 0 1-7-7V63a7 7 0 0 1 7-7Z" fill={RED} /><text x="220" y="76" fontSize="17" fill={BONE} {...letter}>Crown!</text></g>
    </>
  )
}

function Song() {
  return (
    <>
      <g className="s-disc">
        <circle cx="96" cy="60" r="56" fill={PRESS} />
        {[47, 39, 31].map((r) => <circle key={r} cx="96" cy="60" r={r} fill="none" stroke="#4a3e3c" strokeWidth="1.5" />)}
        <path d="M96 60 62 22M96 60l34 38" stroke="#4a3e3c" strokeWidth="5" opacity="0.6" />
        <circle cx="96" cy="60" r="21" fill={RED} />
        <text x="96" y="70" fontSize="28" fill={BONE} {...letter}>?</text>
      </g>
      <g className="s-arm"><path d="M168 14 146 62l-14 8" fill="none" stroke={PRESS} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="168" cy="14" r="8" fill={RED} {...cut} /></g>
      {[30, 52, 40, 62, 34].map((h, i) => <rect key={i} x={182 + i * 13} y={112 - h} width="8" height={h} rx="3" fill={i % 2 ? RED : PRESS} className="s-bar" style={{ animationDelay: `${i * -170}ms` }} />)}
    </>
  )
}

function Somewhere() {
  return (
    <>
      <path d="M44 22 90 8v98l-46 14Z" fill={BONE} /><path d="M90 8l56 14v98L90 106Z" fill={mix(BONE, PRESS, 0.2)} /><path d="M146 22 206 8v98l-60 14Z" fill={BONE} />
      <path d="M44 74q26-20 46-12t56 14 60-18" fill="none" stroke="#a09088" strokeWidth="5" /><path d="M66 15 74 111M176 15l-8 100M110 13l12 101" stroke="#a09088" strokeWidth="2.5" opacity="0.7" />
      <path d="M84 72Q130 30 182 52" fill="none" stroke={RED} strokeWidth="4" strokeDasharray="1 8" strokeLinecap="round" className="s-far" />
      <g className="s-flag"><circle cx="182" cy="52" r="12" fill={GOOD} /><g transform="translate(182 52)">{tick}</g></g>
      <g className="s-spot"><ellipse cx="84" cy="74" rx="10" ry="4" fill={PRESS} opacity="0.35" /></g>
      <g className="s-pin"><path d="M84 73C62 45 59 37 59 27a25 25 0 0 1 50 0C109 37 106 45 84 73Z" fill={RED} {...cut} /><circle cx="84" cy="27" r="9" fill={BONE} {...cut} /></g>
    </>
  )
}

function TruthDare() {
  const card = (x: number, stock: string, ink: string, word: string, turn: number) => (
    <g transform={`translate(${x} 62) rotate(${turn})`}><rect x="-26" y="-36" width="52" height="72" rx="8" fill={stock} /><text y="11" fontSize="33" fill={ink} {...letter}>{word}</text></g>
  )
  return (
    <>
      <g className="s-truth">{card(48, BONE, PRESS, '?', -8)}</g>
      <g className="s-dare">{card(212, COAL, BONE, '!', 8)}</g>
      <circle cx="130" cy="62" r="51" fill="#a81222" />
      <g className="s-bottle"><path d="M125 13h10v26q11 6 11 19v48h-32V58q0-13 11-19Z" fill={WINE} {...cut} /><path d="M124 9h12v11h-12Z" fill={BONE} {...cut} /><path d="M114 66h32v22h-32Z" fill={BONE} {...cut} /></g>
    </>
  )
}

function KnowMe() {
  const bubble = 'M8 0h34a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z'
  /* Two wrong guesses, then the heart they were thinking of. */
  const heart = <g transform="translate(12 8) scale(1.1)" fill={RED}><PipShape suit="hearts" /></g>
  return (
    <>
      <g className="s-nod">{at(12, 25, 0.77, <Figure piece="queen" light={RED} shade="#8f0f1d" line={PRESS} />)}</g>
      <g className="s-nod2">{at(170, 25, 0.77, <Figure piece="knight" {...dark} />)}</g>
      <g transform="translate(76 8)"><path d={bubble} fill="#fffaf1" stroke={RED} strokeWidth="3" />{heart}</g>
      <g transform="translate(134 44)"><path d={bubble} fill={COAL} /><circle cx="25" cy="21" r="11" fill={BONE} className="s-try1" /><rect x="15" y="11" width="20" height="20" rx="3" fill={BONE} className="s-try2" /><g className="s-try3">{heart}</g></g>
      <g className="s-match"><g transform="translate(184 46)"><circle r="12" fill={GOOD} />{tick}</g></g>
    </>
  )
}

function Wordle() {
  const row = (word: string, y: number, marks: (string | null)[], name?: string) => [...word].map((l, i) => (
    <g key={i} transform={`translate(${53 + i * 31} ${y})`}><g className={name} style={{ animationDelay: `${i * 170}ms` }}>
      <rect width="28" height="28" rx="5" fill={marks[i] ?? COAL} className={name && 's-face'} />
      <text x="14" y="21.5" fontSize="20" fill={marks[i] ? PRESS : BONE} {...letter}>{l}</text>
    </g></g>
  ))
  return (
    <>
      {row('CRANE', 14, [GOOD, null, null, GOLD, GOLD])}
      {row('COVEN', 45, [GOOD, GOOD, GOOD, GOOD, GOOD], 's-flip')}
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={54.5 + i * 31} y={77.5} width="25" height="25" rx="4" fill="none" stroke="#b8a995" strokeWidth="2.5" />)}
    </>
  )
}

function PenFight() {
  const pen = (cap: string) => <><path d="M-38 -6h56v12h-56Z" fill={BONE} {...cut} /><path d="M18 -6 36 0 18 6Z" fill={PRESS} {...cut} /><path d="M-38 -6h26v12h-26Z" fill={cap} {...cut} /><path d="M-32 -10h22" stroke={PRESS} strokeWidth="4" strokeLinecap="round" /></>
  return (
    <>
      <path d="M48 44h132l22 50H20Z" fill={COAL} /><path d="M20 94h182v10H20Z" fill={PRESS} /><path d="M34 104v14M188 104v14" stroke={PRESS} strokeWidth="9" />
      <path d="M130 45l11 48" stroke="#4a3e3c" strokeWidth="2" strokeDasharray="4 5" />
      <g transform="translate(162 66)"><g className="s-loser"><g transform="rotate(-62)">{pen(WINE)}</g></g></g>
      <g className="s-bump"><path d="M150 40l5 11 12-4-5 11 11 6-12 4 3 12-10-7-8 9-1-12-12 0 9-8-8-9 12 0Z" fill={GOLD} /></g>
      <g transform="translate(80 70)"><g className="s-flick">{pen(RED)}</g></g>
    </>
  )
}

function FightKaro() {
  const glove = <Prop name="glove" />
  return (
    <>
      {[30, 54, 78].map((y, i) => <path key={y} d={`M10 ${y}H250`} stroke={i === 1 ? BONE : RED} strokeWidth="4" opacity="0.55" />)}
      <path d="M8 14h10v97H8ZM242 14h10v97h-10Z" fill="#4a3e3c" /><path d="M0 110h260v10H0Z" fill="#3a302e" />
      <g className="s-left"><g transform="translate(118 12) scale(-0.84 0.84)"><Figure piece="knight" light={BONE} shade="#b8a995" line={PRESS} /></g><g className="s-jab">{at(82, 36, 0.72, glove)}</g></g>
      <g className="s-rightman">{at(142, 12, 0.84, <Figure piece="knight" light={RED} shade="#8f0f1d" line={PRESS} />)}<g className="s-jab2"><g transform="translate(178 36) scale(-0.72 0.72)">{glove}</g></g></g>
      <g className="s-pow"><path d="M130 14l7 15 16-6-6 16 15 8-16 5 4 17-14-10-11 13-2-17-17 1 12-12-11-13 17 0Z" fill={GOLD} /></g>
    </>
  )
}

const SCENES: Record<GameId, () => ReactNode> = { mafia: Mafia, trivia: Trivia, draw: Draw, songquiz: Song, geo: Somewhere, truthdare: TruthDare, knowme: KnowMe, wordle: Wordle, penfight: PenFight, fightkaro: FightKaro }

export function Scene({ game, tall = false, className }: { game: GameId; tall?: boolean; className?: string }) {
  const Act = SCENES[game]
  return <svg viewBox={tall ? '0 34 260 234' : '0 3 260 119'} preserveAspectRatio="xMidYMax meet" aria-hidden className={className}><Act /></svg>
}
