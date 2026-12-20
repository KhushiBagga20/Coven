import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

import { Mobius } from '@/components/mobius/Mobius'

const HOLD = 1500

/**
 * The moment between signing in and being in.
 *
 * The page behind is already mounted and fetching, so this spends time that
 * was going to pass anyway. The loop turns once, then the ground opens.
 */
export function MobiusEntrance({ onDone }: { onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const timer = window.setTimeout(() => done.current(), HOLD)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <motion.div
      role="status"
      className="day fixed inset-0 z-[200] flex flex-col items-center justify-center bg-butter"
      initial={{ clipPath: 'circle(0% at 50% 50%)' }}
      animate={{ clipPath: 'circle(120% at 50% 50%)' }}
      exit={{ clipPath: 'circle(0% at 50% 50%)' }}
      transition={{ duration: 0.55, ease: [0.65, 0, 0.35, 1] }}
    >
      <Mobius tone="lamp" size="min(62vmin, 26rem)" />
      <p className="font-poster text-[clamp(1.8rem,5vw,3rem)]">Finding your coat…</p>
    </motion.div>
  )
}
