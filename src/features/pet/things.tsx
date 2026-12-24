import type { ReactNode } from 'react'

import { BONE, PRESS, RED } from '@/features/deck/inks'
import type { Food } from '@/features/pet/types'

/**
 * Everything around the pet: what it eats, what you do with it, and what
 * floats off it afterwards. Flat, and lit from the left, like the pieces on
 * the cards.
 */

const GOLD = '#e9a83a'
const GOLD_SHADE = '#c4842a'
const RED_SHADE = '#a01220'
const BONE_SHADE = '#d9c9b4'
const INK = '#2c2423'

const FOOD_ART: Record<Food, ReactNode> = {
  cookie: (
    <>
      <circle cx="32" cy="32" r="22" fill={GOLD} />
      <path d="M34 10a22 22 0 0 1 0 44Z" fill={GOLD_SHADE} />
      <g fill={INK}><circle cx="24" cy="25" r="3.6" /><circle cx="39" cy="22" r="3" /><circle cx="42" cy="37" r="3.6" /><circle cx="28" cy="42" r="3.2" /></g>
    </>
  ),
  fish: (
    <>
      <path d="M44 32 58 19v26Z" fill={RED_SHADE} />
      <path d="M6 32c6-12 16-16 24-16s15 6 19 16c-4 10-11 16-19 16S12 44 6 32Z" fill={RED} />
      <path d="M30 16c8 0 15 6 19 16-4 10-11 16-19 16 5-10 5-22 0-32Z" fill={RED_SHADE} />
      <circle cx="18" cy="28" r="3" fill={BONE} />
    </>
  ),
  carrot: (
    <>
      <path d="M36 22c2-8 8-12 14-13-1 4-2 6-4 8 5-1 8 0 11 1-4 6-10 9-17 8Z" fill={INK} />
      <path d="M42 22c5 5 5 11 0 16S20 55 8 56c1-12 13-29 18-34s11-5 16 0Z" fill={GOLD} />
      <path d="M42 22c5 5 5 11 0 16S20 55 8 56Z" fill={GOLD_SHADE} />
      <path d="M24 30l5 5M19 39l5 5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  bamboo: (
    <>
      <path d="M26 6h12v52H26Z" fill={BONE_SHADE} /><path d="M32 6h6v52h-6Z" fill="#a09088" />
      <path d="M23 22h18M23 40h18" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M41 20c3-8 9-11 17-11-1 8-7 13-17 11ZM23 38c-3-8-9-11-17-11 1 8 7 13 17 11Z" fill={INK} />
    </>
  ),
  icecream: (
    <>
      <path d="M20 32h24L32 60Z" fill={GOLD} /><path d="M33 32h11L32 60Z" fill={GOLD_SHADE} />
      <path d="M16 30a16 16 0 1 1 32 0c0 5-6 6-8 2-2 5-7 5-8 0-2 5-7 5-8 0-2 4-8 3-8-2Z" fill={RED} />
      <path d="M33 14a16 16 0 0 1 15 16c0 5-6 6-8 2-1.5 4-5 4.5-7 2Z" fill={RED_SHADE} />
      <circle cx="32" cy="10" r="4.5" fill={INK} />
    </>
  ),
  pizza: (
    <>
      <path d="M10 18c14-9 30-9 44 0l-4 7c-12-7-24-7-36 0Z" fill={GOLD_SHADE} />
      <path d="M14 25c12-7 24-7 36 0L32 58Z" fill={GOLD} />
      <g fill={RED}><circle cx="26" cy="29" r="4.4" /><circle cx="39" cy="31" r="4" /><circle cx="32" cy="43" r="3.8" /></g>
    </>
  ),
}

export const FOOD_NAME: Record<Food, string> = { cookie: 'Cookie', fish: 'Fish', carrot: 'Carrot', bamboo: 'Bamboo', icecream: 'Ice cream', pizza: 'Pizza' }

export function FoodArt({ food, className }: { food: Food; className?: string }) {
  return <svg viewBox="0 0 64 64" aria-hidden className={className}>{FOOD_ART[food]}</svg>
}

export type CareName = 'feed' | 'play' | 'tickle' | 'talk' | 'poke'
const CARE_ART: Record<CareName, ReactNode> = {
  feed: (
    <>
      <path d="M18 29a14 11 0 0 1 28 0Z" fill={GOLD} /><path d="M33 18a14 11 0 0 1 13 11H33Z" fill={GOLD_SHADE} />
      <path d="M6 29h52l-7 23H13Z" fill={RED} /><path d="M34 29h24l-7 23H34Z" fill={RED_SHADE} />
    </>
  ),
  play: (
    <>
      <circle cx="32" cy="32" r="23" fill={RED} /><path d="M34 9a23 23 0 0 1 0 46Z" fill={RED_SHADE} />
      <path d="M14 18c9 7 9 21 0 28M50 18c-9 7-9 21 0 28" fill="none" stroke={BONE} strokeWidth="4" />
    </>
  ),
  tickle: (
    <>
      <path d="M52 8C30 8 14 22 14 44l6 6C42 50 56 34 56 12Z" fill={BONE_SHADE} />
      <path d="M52 8C30 8 14 22 14 44l3 3L54 10Z" fill={INK} />
      <path d="M8 56 46 18" stroke={RED} strokeWidth="3.6" strokeLinecap="round" />
    </>
  ),
  talk: (
    <>
      <rect x="22" y="6" width="20" height="33" rx="10" fill={INK} /><path d="M33 6a10 10 0 0 1 9 10v13a10 10 0 0 1-9 10Z" fill="#4a3f3c" />
      <path d="M14 30a18 18 0 0 0 36 0M32 48v9M22 57h20" fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  poke: (
    <>
      <path d="M58 24H34v24h24Z" fill={INK} />
      <path d="M36 22v28c-10 1-15-3-15-9H9a4.5 4.5 0 0 1 0-9h13c1-6 6-10 14-10Z" fill={BONE_SHADE} />
      <path d="M36 36v14c-10 1-15-3-15-9H9a4.5 4.5 0 0 1-4.5-5Z" fill="#a09088" />
    </>
  ),
}

export function CareArt({ name, className }: { name: CareName; className?: string }) {
  return <svg viewBox="0 0 64 64" aria-hidden className={className}>{CARE_ART[name]}</svg>
}

/** What comes off it when something happens. */
export type GlyphName = 'heart' | 'spark' | 'star' | 'drop' | 'cross' | 'bang' | 'note'
const GLYPH: Record<GlyphName, ReactNode> = {
  heart: <path d="M12 21.500C5 15.7 1.8 12 1.8 8c0-3.3 2.5-5.6 5.4-5.6 2 0 3.7 1.1 4.8 3 1.1-1.9 2.8-3 4.8-3 2.9 0 5.4 2.3 5.4 5.6 0 4-3.2 7.7-10.2 13.500Z" fill={RED} stroke={BONE} strokeWidth="1.6" strokeLinejoin="round" />,
  spark: <path d="M12 1 20.8 12 12 23 3.2 12Z" fill="#f4b740" />,
  star: <path d="m12 1.5 3.2 6.8 7.3 1-5.3 5.2 1.3 7.400L12 18.300l-6.5 3.6 1.3-7.400L1.5 9.300l7.3-1Z" fill="#f4b740" />,
  drop: <path d="M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13Z" fill={BONE} stroke={PRESS} strokeWidth="1.5" />,
  cross: <path d="M9 2v7H2M15 2v7h7M9 22v-7H2M15 22v-7h7" fill="none" stroke="#ff5c63" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />,
  bang: <path d="M9 1h6l-1.3 14h-3.400ZM12 17.500a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.400Z" fill="#ff5c63" />,
  note: <path d="M9 3 21 1v15a3.8 3 0 1 1-2.6-2.900V6L11.6 7.200V19A3.8 3 0 1 1 9 16.100Z" fill={BONE} />,
}
export function Glyph({ name, className }: { name: GlyphName; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={className}>{GLYPH[name]}</svg>
}

/* ── the egg ──────────────────────────────────────────────────────────── */

const CRACK = 'l14-10 10 10 12-11 12 11 12-10 15 11 21-11'
const SPOTS = <g fill={RED}><circle cx="42" cy="50" r="7" /><circle cx="72" cy="38" r="5" /><circle cx="78" cy="98" r="8" /><circle cx="36" cy="106" r="5.5" /></g>
const SHELL = 'M60 8C92 8 108 62 108 88c0 28-22 44-48 44S12 116 12 88C12 62 28 8 60 8Z'

/** An egg, whole or in two halves. `half` draws just one of them. */
export function Egg({ half, cracked = false, className }: { half?: 'top' | 'bottom'; cracked?: boolean; className?: string }) {
  const id = `egg-${half ?? 'whole'}`
  const cut = half === 'top' ? `M12 78${CRACK}V0H12Z` : `M12 78${CRACK}V140H12Z`
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden>
      {half && <clipPath id={id}><path d={cut} /></clipPath>}
      <g clipPath={half && `url(#${id})`}>
        <path d={SHELL} fill={BONE} />
        <path d="M66 8.500C94 14 108 64 108 88c0 28-22 44-42 44Z" fill={BONE_SHADE} />
        {SPOTS}
        {cracked && !half && <path d={`M12 78${CRACK}`} fill="none" stroke={PRESS} strokeWidth="2.6" strokeLinejoin="round" />}
      </g>
    </svg>
  )
}
