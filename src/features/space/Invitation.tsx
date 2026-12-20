import { motion } from 'framer-motion'
import { X } from 'lucide-react'

/**
 * "Someone started something."
 *
 * An invitation rather than a redirect. Being pulled away because somebody
 * else pressed a button would make the room feel like it happens to you.
 * Declining costs one click, and nobody is told.
 */
export function Invitation({ name, what, onJoin, onDismiss }: { name: string; what: string; onJoin: () => void; onDismiss: () => void }) {
  return (
    <motion.div className="pointer-events-none absolute inset-x-0 top-5 z-30 flex justify-center px-4" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      <div role="status" className="pointer-events-auto flex items-center gap-3 rounded-full border-[1.5px] border-press bg-card py-1.5 pl-5 pr-1.5 text-press">
        <p><strong className="font-semibold">{name}</strong> {what}</p>
        <button type="button" onClick={onJoin} className="btn btn-small btn-blue">Join</button>
        <button type="button" onClick={onDismiss} aria-label="Not now" className="grid size-10 place-items-center rounded-full hover:bg-press/10"><X aria-hidden className="size-5" /></button>
      </div>
    </motion.div>
  )
}
