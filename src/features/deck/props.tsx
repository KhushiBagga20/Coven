import { BONE, PRESS } from './inks'

/** Things a court can hold, each in a box about 60 square, for the cards that stand for games. */
export type PropName = 'hat' | 'question' | 'pencil' | 'record' | 'pin' | 'bottle' | 'eye' | 'tiles' | 'pens' | 'glove'

const RED = '#ff6038'
const YELLOW = '#ffc83d'
const line = { stroke: PRESS, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

export function Prop({ name }: { name: PropName }) {
  switch (name) {
    /* On the head, not in the hand. */
    case 'hat':
      return <g transform="translate(-16 12) scale(1.18)"><path d="M-44 0q44 14 88 0q-2-9-20-10l-5-24q-19 7-38 0l-5 24q-18 1-20 10Z" fill={PRESS} /><path d="M-23 -13q23 7 46 0l2 7q-25 8-50 0Z" fill={RED} /></g>
    case 'question':
      return <g transform="translate(20 40)"><circle r="25" fill={BONE} {...line} /><path d="M-8 -7a8 8 0 1 1 11 7q-3 1-3 6M0 14v.1" fill="none" stroke={PRESS} strokeWidth="6" strokeLinecap="round" /></g>
    case 'pencil':
      return <g transform="translate(24 44) rotate(24)"><path d="M-8 -44h16v64H-8Z" fill={YELLOW} {...line} /><path d="M-8 20h16L0 42Z" fill={BONE} {...line} /><path d="M-3 33h6l-3 9Z" fill={PRESS} /><path d="M-8 -44h16v10H-8Z" fill={RED} {...line} /></g>
    case 'record':
      return <g transform="translate(22 48)"><circle r="29" fill={PRESS} /><circle r="22" fill="none" stroke="#3a4a44" strokeWidth="1.5" /><circle r="16" fill="none" stroke="#3a4a44" strokeWidth="1.5" /><circle r="10" fill={RED} /><circle r="2.5" fill={BONE} /></g>
    case 'pin':
      return <g transform="translate(22 60)"><path d="M0 22C-20 -4 -23 -12 -23 -22a23 23 0 0 1 46 0C23 -12 20 -4 0 22Z" fill={RED} {...line} /><circle cy="-22" r="8" fill={BONE} {...line} /></g>
    case 'bottle':
      return <g transform="translate(24 46) rotate(18)"><path d="M-5 -42h10v22q10 5 10 17v38h-30V-3q0-12 10-17Z" fill="#1f7a5c" {...line} /><path d="M-6 -47h12v9H-6Z" fill={RED} {...line} /><path d="M-15 4h30v18h-30Z" fill={BONE} {...line} /></g>
    case 'eye':
      return <g transform="translate(26 40)"><path d="M-32 0Q0 -32 32 0Q0 32 -32 0Z" fill={BONE} {...line} /><circle r="11" fill={PRESS} /><circle cx="4" cy="-4" r="3" fill={BONE} /></g>
    case 'tiles':
      return <g transform="translate(2 18)">{([['A', 0, 0, YELLOW], ['C', 26, 8, BONE], ['E', 6, 28, '#8f9bff']] as const).map(([letter, x, y, fill]) => <g key={letter} transform={`translate(${x} ${y})`}><rect width="25" height="25" rx="4" fill={fill} {...line} /><text x="12.5" y="19" textAnchor="middle" fontSize="18" fontWeight="800" fill={PRESS} style={{ fontFamily: 'var(--font-title)' }}>{letter}</text></g>)}</g>
    case 'pens':
      return <g transform="translate(20 46)">{([[34, '#8f9bff'], [-34, RED]] as const).map(([turn, fill]) => <g key={turn} transform={`rotate(${turn})`}><path d="M-5 -36h10V26L0 38L-5 26Z" fill={BONE} {...line} /><path d="M-5 -36h10v26H-5Z" fill={fill} {...line} /></g>)}</g>
    case 'glove':
      return <g transform="translate(22 46)"><path d="M-24 -8c0-20 12-28 28-26 16 1 22 12 21 26-1 11-6 16-9 22h-30c-6-6-10-12-10-22Z" fill={RED} {...line} /><path d="M-24 -4c-8 0-10 12-2 15 7 2 14-1 16-7" fill={RED} {...line} /><path d="M-14 14h32v13h-32Z" fill={BONE} {...line} /></g>
  }
}
