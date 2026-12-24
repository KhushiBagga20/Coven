import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

import { SPRING } from '@/lib/motion'

/**
 * The one place that says what's going on: a question or a fact, a line that
 * explains it, and the button that answers it. A phone keeps the button by
 * the thumb instead (`ActionBar`).
 */
export function Say({ title, line, action, status, clock }: { title: string; line?: ReactNode; action?: ReactNode; status?: ReactNode; /** On a phone, the header hasn't the room for it. */ clock?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-8">
      <div className="min-w-0 flex-1" aria-live="polite">
        <div className="flex items-start justify-between gap-4">
          <motion.h2 key={title} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.page} className="title title-l min-w-0 pb-1">{title}</motion.h2>
          {/* Outside the live region's business: it would be read out every second. */}
          {clock && <div aria-hidden className="shrink-0 sm:hidden">{clock}</div>}
        </div>
        {line && <p className="mt-1.5 max-w-[54ch] text-[1.05rem] leading-snug text-mist sm:text-[1.12rem]">{line}</p>}
      </div>
      {(action || status) && (
        <div className="flex shrink-0 flex-col items-end gap-2 max-lg:hidden">
          {action}
          {status && <p className="text-dusk">{status}</p>}
        </div>
      )}
    </header>
  )
}

export function ActionBar({ action, status }: { action?: ReactNode; status?: ReactNode }) {
  if (!action && !status) return null
  return (
    <div className="sheet relative z-10 flex min-h-14 shrink-0 items-center justify-between gap-4 border-t border-line bg-void py-2.5 lg:hidden">
      {status && <p className="min-w-0 text-[0.97rem] leading-snug text-mist">{status}</p>}
      {action && <div className={status ? 'shrink-0' : 'flex-1 [&>button]:w-full'}>{action}</div>}
    </div>
  )
}
