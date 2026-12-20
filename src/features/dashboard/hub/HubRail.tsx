import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'

import { Die } from '@/components/coven/Pieces'
import type { ActivityId } from '@/features/dashboard/hub/activities'
import { cn } from '@/lib/utils'

export type RailItem = {
  key: string
  label: string
  /** A shorter label, for where there is only room for a word. */
  short?: string
  hint?: string
  icon: LucideIcon
  /** Given this control's box, so a screen can open *from* where it sits. */
  onClick: (from?: DOMRect) => void
  active?: boolean
  /** Something is happening in here right now, even if you aren't in it. */
  live?: boolean
  /** Leaving is destructive-ish; it should not look like the others. */
  danger?: boolean
  /** A count worth showing on the button itself, such as unread messages. */
  badge?: number
}

const INK = 'var(--color-ink)'
const PAPER = 'var(--color-paper)'

/** One small object per activity, standing in for an icon. */
const ART: Record<ActivityId, { piece: string; side: string; art: ReactElement }> = {
  watch: {
    piece: 'var(--color-lavender)',
    side: 'var(--color-lavender-deep)',
    art: (
      <>
        <path d="M14 70L96 58L86 80L24 82Z" fill="rgb(27 32 80 / 0.22)" />
        <rect x="8" y="18" width="80" height="54" rx="11" fill="var(--color-plum)" />
        <rect x="15" y="25" width="66" height="40" rx="6" fill="var(--color-butter)" />
        <path d="M41 34L60 45L41 56Z" fill="var(--color-plum)" />
      </>
    ),
  },
  music: {
    piece: 'var(--color-rose)',
    side: '#c9799c',
    art: (
      <>
        <ellipse cx="56" cy="54" rx="38" ry="34" fill="rgb(27 32 80 / 0.2)" />
        <circle cx="48" cy="48" r="38" fill={INK} />
        <circle cx="48" cy="48" r="27" fill="none" stroke="#4a5596" strokeWidth="3" />
        <path d="M48 48L16 28A38 38 0 0 1 32 14Z" fill="#4a5596" opacity="0.7" />
        <circle cx="48" cy="48" r="13" fill="var(--color-teal)" />
        <circle cx="48" cy="48" r="3" fill={INK} />
      </>
    ),
  },
  games: { piece: 'var(--color-butter)', side: 'var(--color-butter-deep)', art: <Die x={46} y={88} scale={0.78} tone="cobalt" pips={PAPER} faces={[5, 3, 6]} /> },
  study: {
    piece: 'var(--color-mint)',
    side: 'var(--color-mint-deep)',
    art: (
      <>
        <path d="M20 82L100 66L92 54L24 60Z" fill="rgb(27 32 80 / 0.2)" />
        {([[70, 'var(--color-lagoon)', -4], [50, 'var(--color-cobalt)', 3], [30, 'var(--color-rose)', -5]] as const).map(([y, fill, turn], i) => (
          <g key={y} transform={`translate(${48 + i * 2} ${y}) rotate(${turn})`}>
            <rect x="-36" y="-10" width="72" height="18" rx="5" fill={fill} />
            <path d="M16 -7h17q3 0 3 3v9q0 3 -3 3h-17z" fill={PAPER} />
          </g>
        ))}
      </>
    ),
  },
}

/**
 * What the room can do, as four things you could pick up.
 *
 * Wide enough, each is a tile with its picture and what it is for. On smaller
 * screens they are the pictures with a word under them, in a column; on a phone
 * that column lies down along the bottom, where thumbs are and people aren't.
 */
export function HubRail({ items, className }: { items: RailItem[]; className?: string }) {
  return (
    <motion.nav
      aria-label="Things to do"
      className={cn('pointer-events-auto grid grid-cols-4 gap-2 sm:flex sm:w-20 sm:flex-col sm:gap-2.5 lg:w-56 lg:gap-3.5 [@media(max-height:520px)]:gap-1.5', className)}
      initial="off"
      animate="on"
      variants={{ off: {}, on: { transition: { staggerChildren: 0.05 } } }}
    >
      {items.map((item) => {
        const look = ART[item.key as ActivityId] ?? ART.games
        return (
          <motion.div key={item.key} variants={{ off: { opacity: 0, x: -24 }, on: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 320, damping: 26 } } }}>
            <button
              type="button"
              onClick={(event) => item.onClick(event.currentTarget.getBoundingClientRect())}
              aria-label={item.hint ? `${item.label}: ${item.hint}` : item.label}
              className="piece group relative flex w-full flex-col items-center rounded-[1.35rem] px-1 pb-1.5 pt-1 text-ink lg:flex-row lg:gap-3.5 lg:rounded-[1.6rem] lg:py-2 lg:pl-2.5 lg:pr-4"
              style={{ ['--piece' as string]: look.piece, ['--piece-side' as string]: look.side }}
            >
              <svg viewBox="0 0 104 96" aria-hidden className="w-10 shrink-0 overflow-visible transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:w-12 lg:w-17 [@media(max-height:520px)]:w-8">{look.art}</svg>
              <span className="min-w-0 lg:text-left">
                <span className="block text-[0.78rem] font-semibold leading-tight lg:font-poster lg:text-[1.35rem]">{item.label}</span>
                {item.hint && <span className="hidden truncate text-[0.85rem] lg:block">{item.hint}</span>}
              </span>
              {item.live && <span aria-hidden className="absolute -right-1 -top-1 size-4 rounded-full border-[3px] border-ink bg-emerald-400" />}
            </button>
          </motion.div>
        )
      })}
    </motion.nav>
  )
}
