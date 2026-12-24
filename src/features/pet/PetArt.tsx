import { useEffect, useId, useState } from 'react'
import { motion, useAnimationControls } from 'framer-motion'

import type { Expression, Species } from '@/features/pet/types'

/**
 * The pet, drawn.
 *
 * One chibi body — a big round head on a small round body — dressed four ways
 * by its ears, colours and markings: a black cat, a red puppy, a white rabbit
 * and a panda, flat and lit from the left like the pieces on the cards.
 * Everything that makes it feel alive is
 * motion rather than detail: it breathes, it blinks at uneven intervals, its
 * eyes follow you, its ears twitch, its tail never quite stops, and every
 * interaction lands as a squash or a jump before the face changes. Faces are
 * built from a handful of eye and mouth shapes so a new mood is a new
 * combination, not a new drawing.
 */

type Palette = { fur: string; shade: string; belly: string; inner: string; dark: string; cheek: string }

const PALETTES: Record<Species, Palette> = {
  cat: { fur: '#4f4340', shade: '#352b29', belly: '#f5eee1', inner: '#d61a2c', dark: '#0c0a0a', cheek: '#ff5c63' },
  pup: { fur: '#d61a2c', shade: '#a01220', belly: '#f5eee1', inner: '#6d0f1a', dark: '#0c0a0a', cheek: '#f7b0a8' },
  bunny: { fur: '#f5eee1', shade: '#d9c9b4', belly: '#fffaf0', inner: '#f0988f', dark: '#0c0a0a', cheek: '#f0988f' },
  panda: { fur: '#f5eee1', shade: '#d9c9b4', belly: '#fffaf0', inner: '#352b29', dark: '#0c0a0a', cheek: '#f0988f' },
}

/** How the face is put together for each expression. */
type Face = { eyes: 'open' | 'happy' | 'squeeze' | 'half' | 'wide' | 'sad'; mouth: 'smile' | 'cat' | 'open' | 'frown' | 'flat' | 'o' | 'chew' | 'laugh'; blush: number; ears: 'up' | 'down' | 'perk' }

const FACES: Record<Expression, Face> = {
  idle: { eyes: 'open', mouth: 'cat', blush: 0.35, ears: 'up' },
  happy: { eyes: 'happy', mouth: 'smile', blush: 0.7, ears: 'up' },
  sad: { eyes: 'sad', mouth: 'frown', blush: 0.15, ears: 'down' },
  hungry: { eyes: 'sad', mouth: 'o', blush: 0.2, ears: 'down' },
  ouch: { eyes: 'squeeze', mouth: 'open', blush: 0.5, ears: 'down' },
  giggle: { eyes: 'happy', mouth: 'laugh', blush: 0.9, ears: 'up' },
  grumpy: { eyes: 'half', mouth: 'flat', blush: 0.1, ears: 'down' },
  purr: { eyes: 'happy', mouth: 'cat', blush: 0.9, ears: 'up' },
  yum: { eyes: 'happy', mouth: 'chew', blush: 0.6, ears: 'up' },
  love: { eyes: 'happy', mouth: 'chew', blush: 1, ears: 'up' },
  full: { eyes: 'half', mouth: 'flat', blush: 0.4, ears: 'up' },
  listen: { eyes: 'wide', mouth: 'o', blush: 0.35, ears: 'perk' },
  talk: { eyes: 'open', mouth: 'open', blush: 0.5, ears: 'perk' },
  sleepy: { eyes: 'half', mouth: 'cat', blush: 0.3, ears: 'down' },
}

export function PetArt({
  species,
  expression,
  look = { x: 0, y: 0 },
  mouth = 0,
  bump = 0,
  bumpKind = 'squash',
  face: faceOnly = false,
  className,
}: {
  species: Species
  expression: Expression
  /** Just its face, for somewhere small. */
  face?: boolean
  /** Where it is looking, −1…1 on each axis. */
  look?: { x: number; y: number }
  /** 0–1: how open the mouth is while it talks. */
  mouth?: number
  /** Change this to play a one-off body animation. */
  bump?: number
  bumpKind?: 'squash' | 'jump' | 'shake' | 'wiggle'
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const p = PALETTES[species]
  const face = FACES[expression]
  const blink = useBlink(face.eyes === 'open' || face.eyes === 'wide' || face.eyes === 'sad')
  const body = useAnimationControls()

  useEffect(() => {
    if (!bump) return
    const moves = {
      squash: { scaleX: [1, 1.14, 0.94, 1.03, 1], scaleY: [1, 0.84, 1.07, 0.98, 1], transition: { duration: 0.5 } },
      jump: { y: [0, -26, 0, -8, 0], scaleY: [1, 1.06, 0.92, 1.02, 1], transition: { duration: 0.65 } },
      shake: { rotate: [0, -7, 7, -5, 5, -2, 0], transition: { duration: 0.55 } },
      wiggle: { rotate: [0, 4, -4, 4, -4, 0], y: [0, -3, 0, -3, 0, 0], transition: { duration: 0.8 } },
    }
    void body.start(moves[bumpKind])
  }, [bump, bumpKind, body])

  const lx = Math.max(-1, Math.min(1, look.x)) * 5
  const ly = Math.max(-1, Math.min(1, look.y)) * 3.5

  return (
    <svg viewBox={faceOnly ? '26 0 148 148' : '0 -36 200 246'} className={className} role="img" aria-label={`${species}, ${expression}`}>
      <defs>
        {/* A hard edge, not a glow: light on the left, shade on the right. */}
        <linearGradient id={`${id}fur`}>
          <stop offset="58%" stopColor={p.fur} />
          <stop offset="58%" stopColor={p.shade} />
        </linearGradient>
      </defs>

      {/* Ground shadow — stays put while the body moves. */}
      <motion.ellipse cx="100" cy="200" rx="52" ry="7" fill="black" opacity={0.28} animate={{ scaleX: [1, 0.92, 1] }} transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }} />

      <motion.g animate={body} style={{ originX: 0.5, originY: 1 }}>
        {/* Breathing. */}
        <motion.g animate={{ scaleY: [1, 1.025, 1], scaleX: [1, 0.99, 1] }} transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }} style={{ originX: 0.5, originY: 1 }}>
          <Tail species={species} p={p} id={id} happy={face.ears !== 'down'} />

          {/* Feet. */}
          <ellipse cx="78" cy="192" rx="17" ry="10" fill={species === 'panda' ? p.inner : p.fur} />
          <ellipse cx="122" cy="192" rx="17" ry="10" fill={species === 'panda' ? p.inner : p.fur} />

          {/* Body. */}
          <ellipse cx="100" cy="160" rx="46" ry="38" fill={`url(#${id}fur)`} />
          <ellipse cx="100" cy="168" rx="28" ry="25" fill={p.belly} />

          {/* Arms. */}
          <motion.ellipse
            cx="60"
            cy="160"
            rx="11"
            ry="17"
            fill={species === 'panda' ? p.inner : p.fur}
            animate={expression === 'giggle' || expression === 'love' ? { rotate: [20, 40, 20] } : expression === 'hungry' ? { rotate: -35, x: 12 } : { rotate: 18 }}
            transition={expression === 'giggle' || expression === 'love' ? { repeat: Infinity, duration: 0.4 } : { duration: 0.3 }}
            style={{ originX: 0.5, originY: 0.1 }}
          />
          <motion.ellipse
            cx="140"
            cy="160"
            rx="11"
            ry="17"
            fill={species === 'panda' ? p.inner : p.fur}
            animate={expression === 'giggle' || expression === 'love' ? { rotate: [-20, -40, -20] } : expression === 'hungry' ? { rotate: 35, x: -12 } : { rotate: -18 }}
            transition={expression === 'giggle' || expression === 'love' ? { repeat: Infinity, duration: 0.4, delay: 0.2 } : { duration: 0.3 }}
            style={{ originX: 0.5, originY: 0.1 }}
          />

          {/* Head, which tilts a little toward wherever it's looking. */}
          <motion.g animate={{ rotate: lx * 0.9, y: ly * 0.6 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }} style={{ originX: 0.5, originY: 0.9 }}>
            <Ears species={species} p={p} id={id} pose={face.ears} />
            <circle cx="100" cy="86" r="60" fill={`url(#${id}fur)`} />
            {species === 'cat' && (
              <g fill={p.shade} opacity={0.55}>
                <path d="M100 27 q-5 12 0 20 q5 -8 0 -20z" />
                <path d="M82 30 q-3 10 1 16 q3 -8 -1 -16z" />
                <path d="M118 30 q3 10 -1 16 q-3 -8 1 -16z" />
              </g>
            )}
            {species === 'pup' && <ellipse cx="124" cy="70" rx="16" ry="14" fill={p.inner} opacity={0.55} />}
            {/* Muzzle. */}
            <ellipse cx="100" cy="112" rx="26" ry="18" fill={p.belly} />

            {/* Eyes follow you. */}
            <motion.g animate={{ x: lx, y: ly }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
              {species === 'panda' && (
                <g fill={p.inner}>
                  <ellipse cx="76" cy="88" rx="17" ry="21" transform="rotate(25 76 88)" />
                  <ellipse cx="124" cy="88" rx="17" ry="21" transform="rotate(-25 124 88)" />
                </g>
              )}
              <Eye cx={76} cy={88} kind={face.eyes} blink={blink} side="left" species={species} />
              <Eye cx={124} cy={88} kind={face.eyes} blink={blink} side="right" species={species} />
            </motion.g>

            {/* Cheeks. */}
            <motion.g animate={{ opacity: face.blush }} transition={{ duration: 0.4 }}>
              <ellipse cx="62" cy="108" rx="11" ry="6.5" fill={p.cheek} opacity={0.55} />
              <ellipse cx="138" cy="108" rx="11" ry="6.5" fill={p.cheek} opacity={0.55} />
            </motion.g>

            {/* Nose. */}
            <path d={species === 'pup' || species === 'panda' ? 'M92 101 q8 -6 16 0 q-2 7 -8 8 q-6 -1 -8 -8z' : 'M95 103 q5 -3 10 0 q-2 5 -5 5.5 q-3 -0.5 -5 -5.5z'} fill={species === 'bunny' ? p.inner : p.dark} />
            <Mouth kind={face.mouth} open={mouth} dark={p.dark} tongue={p.inner} species={species} />

            {species === 'cat' && (
              <g stroke={p.belly} strokeWidth="1.8" strokeLinecap="round" opacity={0.7}>
                <path d="M70 110 l-24 -4" />
                <path d="M70 116 l-24 3" />
                <path d="M130 110 l24 -4" />
                <path d="M130 116 l24 3" />
              </g>
            )}
            {expression === 'sad' && <Tear />}
            {expression === 'grumpy' && <AngerMark />}
            {expression === 'ouch' && <SweatDrop />}
          </motion.g>
        </motion.g>
      </motion.g>
    </svg>
  )
}

/** Blinks every few seconds, irregularly, sometimes twice. */
function useBlink(enabled: boolean) {
  const [shut, setShut] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let timer: number
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          setShut(true)
          window.setTimeout(() => {
            setShut(false)
            if (Math.random() < 0.2) {
              window.setTimeout(() => {
                setShut(true)
                window.setTimeout(() => setShut(false), 110)
              }, 160)
            }
            schedule()
          }, 120)
        },
        2200 + Math.random() * 3200,
      )
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [enabled])
  return shut
}

function Eye({ cx, cy, kind, blink, side, species }: { cx: number; cy: number; kind: Face['eyes']; blink: boolean; side: 'left' | 'right'; species: Species }) {
  /* A cat's eyes catch the light. The others are plain dark. */
  const cat = species === 'cat'
  const stroke = cat ? '#f4b740' : species === 'panda' ? '#f5eee1' : '#0c0a0a'
  if (kind === 'happy') {
    return <path d={`M${cx - 10} ${cy + 3} Q${cx} ${cy - 10} ${cx + 10} ${cy + 3}`} fill="none" stroke={stroke} strokeWidth="4.5" strokeLinecap="round" />
  }
  if (kind === 'squeeze') {
    const d = side === 'left' ? `M${cx - 9} ${cy - 8} L${cx + 7} ${cy} L${cx - 9} ${cy + 8}` : `M${cx + 9} ${cy - 8} L${cx - 7} ${cy} L${cx + 9} ${cy + 8}`
    return <path d={d} fill="none" stroke={stroke} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  }
  const wide = kind === 'wide'
  const rx = wide ? 11 : 10
  const ry = wide ? 14.5 : 13
  return (
    <g>
      <motion.g animate={{ scaleY: blink ? 0.08 : kind === 'half' ? 0.5 : 1 }} transition={{ duration: 0.07 }} style={{ originX: 0.5, originY: kind === 'half' ? 1 : 0.5 }}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={cat ? '#f4b740' : '#0c0a0a'} />
        {cat && <ellipse cx={cx} cy={cy} rx={wide ? 7 : 4.5} ry={wide ? 11.5 : 10.5} fill="#0c0a0a" />}
        <circle cx={cx + (cat ? 1.5 : 3.5)} cy={cy - 5} r={cat ? 2.4 : wide ? 4.6 : 4} fill="#f5eee1" />
      </motion.g>
      {kind === 'half' && <path d={`M${cx - 12} ${cy - 1} L${cx + 12} ${cy - 1}`} stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />}
      {kind === 'sad' && (
        <path
          d={side === 'left' ? `M${cx - 11} ${cy - 18} L${cx + 7} ${cy - 23}` : `M${cx + 11} ${cy - 18} L${cx - 7} ${cy - 23}`}
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
    </g>
  )
}

function Mouth({ kind, open, dark, tongue, species }: { kind: Face['mouth']; open: number; dark: string; tongue: string; species: Species }) {
  const t = species === 'panda' || species === 'pup' ? '#d61a2c' : tongue
  const line = { fill: 'none', stroke: dark, strokeWidth: 3, strokeLinecap: 'round' as const }
  /* Talking: an opening that follows the voice. */
  if (kind === 'open' || open > 0.05) {
    const h = 4 + Math.max(open, kind === 'open' ? 0.6 : 0) * 12
    return (
      <g>
        <ellipse cx="100" cy={116 + h / 2} rx={8 + h * 0.25} ry={h} fill={dark} />
        <ellipse cx="100" cy={116 + h * 1.1} rx={6} ry={h * 0.45} fill={t} />
      </g>
    )
  }
  switch (kind) {
    case 'smile':
      return <path d="M88 113 Q100 125 112 113" {...line} />
    case 'cat':
      return <path d="M89 112 Q94.5 118 100 112 Q105.5 118 111 112" {...line} />
    case 'frown':
      return <path d="M90 120 Q100 111 110 120" {...line} />
    case 'flat':
      return <path d="M92 116 L108 116" {...line} />
    case 'o':
      return <ellipse cx="100" cy="117" rx="4.5" ry="5.5" fill={dark} />
    case 'laugh':
      return (
        <g>
          <path d="M86 112 Q100 134 114 112 Z" fill={dark} />
          <path d="M93 121 Q100 128 107 121 Q100 118 93 121Z" fill={t} />
        </g>
      )
    case 'chew':
      /* Chewing: the smile squashes and springs back, a transform rather than a path morph. */
      return (
        <motion.path d="M90 113 Q100 122 110 113" {...line} animate={{ scaleY: [1, 0.35, 1] }} transition={{ repeat: Infinity, duration: 0.35 }} style={{ originX: 0.5, originY: 0 }} />
      )
  }
}

function Ears({ species, p, id, pose }: { species: Species; p: Palette; id: string; pose: Face['ears'] }) {
  const tilt = pose === 'down' ? 1 : pose === 'perk' ? -1 : 0
  const twitch = { repeat: Infinity, repeatDelay: 4.5, duration: 0.35 }
  if (species === 'cat') {
    return (
      <>
        <motion.g animate={{ rotate: [tilt * -22, tilt * -22 - 8, tilt * -22] }} transition={twitch} style={{ originX: 0.75, originY: 1 }}>
          <path d="M48 62 L56 14 L92 40 Z" fill={`url(#${id}fur)`} stroke={p.shade} strokeWidth="1" strokeLinejoin="round" />
          <path d="M58 52 L61 26 L80 41 Z" fill={p.inner} />
        </motion.g>
        <motion.g animate={{ rotate: tilt * 22 }} transition={{ duration: 0.3 }} style={{ originX: 0.25, originY: 1 }}>
          <path d="M152 62 L144 14 L108 40 Z" fill={`url(#${id}fur)`} stroke={p.shade} strokeWidth="1" strokeLinejoin="round" />
          <path d="M142 52 L139 26 L120 41 Z" fill={p.inner} />
        </motion.g>
      </>
    )
  }
  if (species === 'pup') {
    return (
      <>
        <motion.ellipse cx="44" cy="80" rx="17" ry="34" fill={p.inner} animate={{ rotate: 20 + tilt * 12 }} transition={{ type: 'spring', stiffness: 120, damping: 8 }} style={{ originX: 0.5, originY: 0 }} />
        <motion.ellipse cx="156" cy="80" rx="17" ry="34" fill={p.inner} animate={{ rotate: [-20 - tilt * 12, -26 - tilt * 12, -20 - tilt * 12] }} transition={twitch} style={{ originX: 0.5, originY: 0 }} />
      </>
    )
  }
  if (species === 'bunny') {
    return (
      <>
        <motion.g animate={{ rotate: -10 + tilt * -38 }} transition={{ type: 'spring', stiffness: 90, damping: 10 }} style={{ originX: 0.5, originY: 1 }}>
          <rect x="64" y="-30" width="30" height="80" rx="15" fill={`url(#${id}fur)`} />
          <rect x="71" y="-20" width="16" height="60" rx="8" fill={p.inner} />
        </motion.g>
        <motion.g animate={{ rotate: [10 + tilt * 38, 18 + tilt * 38, 10 + tilt * 38] }} transition={twitch} style={{ originX: 0.5, originY: 1 }}>
          <rect x="106" y="-30" width="30" height="80" rx="15" fill={`url(#${id}fur)`} />
          <rect x="113" y="-20" width="16" height="60" rx="8" fill={p.inner} />
        </motion.g>
      </>
    )
  }
  return (
    <>
      <motion.circle cx="52" cy="42" r="18" fill={p.inner} animate={{ y: tilt * 6 }} />
      <motion.circle cx="148" cy="42" r="18" fill={p.inner} animate={{ y: [tilt * 6, tilt * 6 - 3, tilt * 6] }} transition={twitch} />
    </>
  )
}

function Tail({ species, p, id, happy }: { species: Species; p: Palette; id: string; happy: boolean }) {
  const wag = { repeat: Infinity, duration: happy ? 0.5 : 2.2, ease: 'easeInOut' as const }
  if (species === 'cat') {
    return (
      <motion.path
        d="M140 176 Q178 172 172 136 Q168 116 178 106"
        fill="none"
        stroke={p.shade}
        strokeWidth="11"
        strokeLinecap="round"
        animate={{ rotate: happy ? [-6, 8, -6] : [-3, 3, -3] }}
        transition={wag}
        style={{ originX: 0, originY: 1 }}
      />
    )
  }
  if (species === 'pup') {
    return (
      <motion.ellipse cx="150" cy="168" rx="8" ry="20" fill={p.shade} animate={{ rotate: happy ? [10, 42, 10] : [22, 28, 22] }} transition={wag} style={{ originX: 0.5, originY: 1 }} />
    )
  }
  if (species === 'bunny') {
    return <motion.circle cx="144" cy="180" r="12" fill={`url(#${id}fur)`} animate={{ scale: [1, 1.08, 1] }} transition={wag} />
  }
  return <circle cx="142" cy="180" r="9" fill={p.inner} />
}

function Tear() {
  return (
    <motion.path
      d="M66 100 q-4 8 0 11 q4 -3 0 -11z"
      fill="#f5eee1" stroke="#0c0a0a" strokeWidth="1"
      initial={{ y: 0, opacity: 0 }}
      animate={{ y: [0, 14], opacity: [0, 1, 0] }}
      transition={{ repeat: Infinity, duration: 1.8, repeatDelay: 1.2 }}
    />
  )
}

function AngerMark() {
  return (
    <g stroke="#ff5c63" strokeWidth="4" strokeLinecap="round" transform="translate(140 40)">
      <path d="M0 6 q6 -2 6 -8 M10 -2 q2 6 8 6 M18 12 q-6 2 -6 8 M8 20 q-2 -6 -8 -6" fill="none" />
    </g>
  )
}

function SweatDrop() {
  return <motion.path d="M150 52 q-6 10 0 14 q6 -4 0 -14z" fill="#f5eee1" initial={{ y: -6, opacity: 0 }} animate={{ y: 4, opacity: 1 }} />
}
