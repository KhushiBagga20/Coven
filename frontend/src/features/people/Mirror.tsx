import type { CSSProperties } from 'react'
import { motion } from 'framer-motion'

import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { Face } from './Face'
import { Figure } from './Figure'
import { describeLook, type Look } from './look'

/** You, both ways you're ever seen: head to foot at the table, and as a face in a game. */
export function Mirror({ look, tall, className }: { look: Look; tall: string; className?: string }) {
  return (
    <div role="img" aria-label={describeLook(look)} className={cn('relative flex items-end justify-center gap-[6%]', className)} style={{ '--tall': tall, height: `calc(${tall} * 1.09)` } as CSSProperties}>
      <span aria-hidden className="absolute inset-x-[4%] bottom-[-3%] h-[34%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(214_26_44/0.34),transparent)]" />
      <motion.span key={look.pose} initial={{ y: -26, scaleY: 1.03 }} animate={{ y: 0, scaleY: 1 }} transition={SPRING.toss} className="relative block origin-bottom"><span aria-hidden className="figure-shadow" /><Figure look={look} /></motion.span>
      <span aria-hidden className="relative mb-[4%] block w-[calc(var(--tall)*0.3)] max-w-[34%] text-center">
        <Face look={look} className="block w-full shadow-[0_1rem_1.8rem_-0.8rem_#000]" />
        <span className="mt-2 block whitespace-nowrap text-[0.95rem] text-mist">In games</span>
      </span>
    </div>
  )
}
