import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'

/**
 * Where invitations land: above whatever activity is open (135), the talk
 * panel (138) and a popped-out call (140), and under the dock (145). Inside
 * the table they'd be behind every activity, where nobody can press them.
 */
export function Invitations({ inset, children }: { inset: number; children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed left-0 top-5 z-[141] flex flex-col items-center gap-2 px-4 transition-[right] duration-350" style={{ right: `${inset}rem` }}>
      <AnimatePresence>{children}</AnimatePresence>
    </div>
  )
}

/**
 * "Someone started something."
 *
 * An invitation rather than a redirect. Being pulled away because somebody
 * else pressed a button would make the room feel like it happens to you.
 * Declining costs one click, and nobody is told.
 */
export function Invitation({ name, what, onJoin, onDismiss }: { name: string; what: string; onJoin: () => void; onDismiss: () => void }) {
  return (
    <motion.div layout="position" role="status" className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-bone py-1.5 pl-5 pr-1.5 text-press shadow-[0_1.2rem_2.5rem_-0.6rem_#000,0_0_0_0.35rem_var(--color-void)]" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      <p className="flex min-w-0 gap-[0.3em] whitespace-nowrap"><strong className="truncate font-semibold">{name}</strong> <span className="shrink-0">{what}</span></p>
      <button type="button" onClick={onJoin} className="btn btn-small btn-main shrink-0">Join</button>
      <button type="button" onClick={onDismiss} aria-label="Not now" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-press/10"><X aria-hidden className="size-5" /></button>
    </motion.div>
  )
}
