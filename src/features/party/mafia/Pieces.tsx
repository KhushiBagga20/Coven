import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { Card } from '@/features/deck/Card'
import { CardBack } from '@/features/deck/CourtCard'
import { cn } from '@/lib/utils'
import { Emblem } from './art'
import { storyDate, useArc } from './arcs'
import { isFamily, type Role } from './types'

/* ── the role card ────────────────────────────────────────────────────── */

/**
 * Your card, from the same deck as everybody's. Face down until you turn it,
 * and at a table it only shows while you hold it, so the person beside you
 * can't read it over your shoulder. Every role is printed on the same stock:
 * a red card would give the Family away from across the room.
 */
export function RoleCard({
  role,
  title,
  hold = false,
  shown: forced,
  onSeen,
  disabled = false,
  className,
}: {
  role: Role
  title: string
  hold?: boolean
  shown?: boolean
  onSeen?: () => Promise<{ ok?: boolean; error?: string }>
  disabled?: boolean
  className?: string
}) {
  const [turned, setTurned] = useState(false)
  const shown = forced ?? turned
  const red = isFamily(role)
  const reported = useRef(false)
  const pending = useRef(false)
  const reveal = (on: boolean) => {
    setTurned(on)
    if (on && onSeen && !reported.current && !pending.current) {
      pending.current = true
      void onSeen().then((reply) => { reported.current = !!reply.ok }).finally(() => { pending.current = false })
    }
  }
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={shown ? `Your role: ${title}` : hold ? 'Hold to see your role' : 'Turn over your card'}
      onClick={hold ? undefined : () => reveal(!turned)}
      onPointerDown={hold ? () => reveal(true) : undefined}
      onPointerUp={hold ? () => setTurned(false) : undefined}
      onPointerLeave={hold ? () => setTurned(false) : undefined}
      onPointerCancel={hold ? () => setTurned(false) : undefined}
      onBlur={hold ? () => setTurned(false) : undefined}
      onKeyDown={hold ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(true) }
      } : undefined}
      onKeyUp={hold ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTurned(false) }
      } : undefined}
      className={cn(
        /* As wide as fits — and never taller than the screen has room for, sideways on a phone included. */
        '@container relative aspect-[5/7] w-[clamp(6rem,calc((100dvh-15rem)*0.7),14rem)] select-none touch-none outline-none rounded-[7cqw] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-signal sm:w-[clamp(6rem,calc((100dvh-15rem)*0.7),16rem)]',
        className,
      )}
    >
      {/* A flip that works everywhere: the card narrows to its edge, turns over, and opens again. */}
      <AnimatePresence mode="wait" initial={false}>
        {!shown ? (
          <motion.div
            key="back"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ scaleX: 0 }}
            transition={{ duration: 0.16, ease: 'easeIn' }}
            className="absolute inset-0"
          >
            <span className="lift"><CardBack /></span>
            <span className="absolute inset-x-0 bottom-[11%] mx-auto w-fit rounded-[0.5rem] bg-[var(--noir-paper)] px-[0.7em] py-[0.25em] text-[clamp(0.72rem,6.5cqw,1rem)] font-semibold text-[var(--noir-ink-1)]">{hold ? 'Hold to look' : 'Turn it over'}</span>
          </motion.div>
        ) : (
          <motion.div
            key="face"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            exit={{ scaleX: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            <Card suit={red ? 'hearts' : 'spades'} rank="" className="h-full items-center justify-center gap-[7cqw] rounded-[7cqw] px-[9cqw] py-[12cqw] [&_.card-corner]:left-[5cqw] [&_.card-corner]:top-[5cqw] [&_.card-corner]:text-[max(0.85rem,11cqw)] [&_.card-corner+.card-corner]:inset-[auto_5cqw_5cqw_auto] [&_.card-corner_svg]:size-[max(0.6rem,7cqw)]">
              <Emblem role={role} className={cn('w-[58%]', red ? 'text-hearts' : 'text-press')} />
              <span className="title text-center text-[clamp(1rem,13cqw,2.2rem)]" style={{ color: red ? 'var(--color-hearts)' : undefined }}>{title}</span>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  )
}

/* ── the morning edition ──────────────────────────────────────────────── */

/** The morning paper, spun onto the table like an old film's front page. */
export function Newspaper({ round, headline, story, photo }: { round: number; headline: string; story: string; photo?: React.ReactNode }) {
  const arc = useArc()
  return (
    <motion.article
      initial={{ rotate: -360, scale: 0.2, opacity: 0 }}
      animate={{ rotate: -1.5, scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 150, damping: 17 }}
      className="noir-paper w-full max-w-[36rem] rounded-[1.1rem] px-5 py-5 sm:px-8 sm:py-7"
    >
      <header className="flex items-baseline justify-between gap-4 border-b-2 border-press pb-2.5">
        <p className="title text-[1.35rem]">{arc.paper}</p>
        <p className="text-right text-[0.92rem] text-[#63554f]">{storyDate(arc, round)}</p>
      </header>
      <h3 className="mt-5 text-balance text-[clamp(1.9rem,5vw,2.9rem)] font-[900] uppercase leading-[0.92] [font-stretch:68%]">{headline}</h3>
      <div className="mt-5 flex items-start gap-5">
        {photo && <div className="w-24 shrink-0 sm:w-32">{photo}</div>}
        <p className="text-[1.05rem] leading-relaxed">{story}</p>
      </div>
    </motion.article>
  )
}

/* ── subtitles ────────────────────────────────────────────────────────── */

/** The narrator's words, typed out as they are spoken, and gone once they've been read. */
export function Subtitles({ id, text }: { id: string | null; text: string | null }) {
  const [shown, setShown] = useState(0)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    setShown(0)
    setGone(false)
    if (!text) return
    const timer = window.setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), 1000 / 13)
    const read = window.setTimeout(() => setGone(true), (text.length / 13) * 1000 + 3500)
    return () => { window.clearInterval(timer); window.clearTimeout(read) }
  }, [id, text])
  return (
    <AnimatePresence mode="wait">
      {text && !gone && (
        <motion.p
          key={id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="mx-auto mb-2 w-fit max-w-[min(58ch,94%)] rounded-[0.8rem] bg-void/85 px-4 py-2 text-center text-[1rem] leading-snug text-mist sm:text-[1.1rem] [@media(max-height:520px)]:hidden"
          aria-live="polite"
        >
          {text.slice(0, shown)}
          <span className="opacity-0">{text.slice(shown)}</span>
        </motion.p>
      )}
    </AnimatePresence>
  )
}

