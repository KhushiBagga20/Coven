import type { ReactNode } from 'react'

import { Disc } from '@/features/play/Disc'
import { cn } from '@/lib/utils'

/** The top of a page: a colour field, a dotted disc, and something standing in front of it. */
export function PageHero({ title, lead, ink, disc, className, art, children }: { title: ReactNode; lead: string; ink: string; disc: string; className?: string; art?: ReactNode; children?: ReactNode }) {
  return (
    <header className={cn('dots relative isolate overflow-hidden rounded-[1.75rem] p-7 text-press sm:p-10 lg:px-12', className)} style={{ backgroundColor: ink }}>
      <Disc ink={disc} className="absolute -bottom-24 -right-20 -z-10 w-52 md:-right-8 md:bottom-auto md:top-1/2 md:w-[26rem] md:-translate-y-1/2" />
      <div className="relative max-w-xl pr-10 md:pr-0">
        <h1 className="title title-xl">{title}</h1>
        <p className="mt-3 max-w-[44ch] text-pretty text-[1.1rem] font-medium">{lead}</p>
        {children}
      </div>
      {art && <div aria-hidden className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-[24rem] md:block">{art}</div>}
    </header>
  )
}
