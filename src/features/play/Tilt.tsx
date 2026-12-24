import type { ReactNode } from 'react'
import { motion, useSpring } from 'framer-motion'

import { calm } from '@/lib/motion'

/** Turns towards the pointer, the way a card does when you tip it to the light. */
export function Tilt({ children, className, most = 14 }: { children: ReactNode; className?: string; most?: number }) {
  const rotateX = useSpring(0, { stiffness: 260, damping: 18 })
  const rotateY = useSpring(0, { stiffness: 260, damping: 18 })
  return (
    <motion.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || calm()) return
        const box = event.currentTarget.getBoundingClientRect()
        rotateY.set(((event.clientX - box.left) / box.width - 0.5) * 2 * most)
        rotateX.set(((event.clientY - box.top) / box.height - 0.5) * -2 * most)
      }}
      onPointerLeave={() => { rotateX.set(0); rotateY.set(0) }}
    >
      {children}
    </motion.div>
  )
}
