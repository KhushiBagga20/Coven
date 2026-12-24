import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { DropdownMenu } from 'radix-ui'

import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

export const menuItem = 'flex cursor-pointer items-center gap-3 rounded-[0.6rem] px-3 py-2.5 font-medium outline-none data-[highlighted]:bg-elevated data-[disabled]:opacity-45'
export const menuBox = 'arrive z-[190] min-w-64 rounded-[1rem] bg-deep p-1.5 shadow-[0_1.5rem_3rem_-1rem_rgb(0_0_0/0.95),0_0_0_1px_var(--color-line)]'

/**
 * The one set of controls.
 *
 * It sits at the bottom of every screen past the front door and nothing else
 * navigates. On a phone it is the full width; on anything bigger it floats.
 */
export function Dock({ label, inset = 0, children }: { label: string; inset?: number; children: ReactNode }) {
  return (
    <div className="@container pointer-events-none fixed bottom-0 left-0 z-[145] flex justify-center px-3 transition-[right] duration-300 max-md:right-0! max-md:px-0" style={{ right: `${inset}rem` }}>
      <motion.nav aria-label={label} initial={{ y: '110%' }} animate={{ y: 0 }} transition={SPRING.card} className="pointer-events-auto flex h-(--tabs) w-full items-stretch gap-0.5 bg-deep px-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 max-md:border-t max-md:border-line md:mb-3 md:h-15 md:w-auto md:gap-1 md:rounded-[1.1rem] md:p-1.5 md:shadow-[0_1.2rem_2.5rem_-0.8rem_#000,0_0_0_1px_var(--color-line)]">
        {children}
      </motion.nav>
    </div>
  )
}

export const DockGap = () => <span aria-hidden className="mx-1 my-2 w-px bg-line max-md:hidden" />

/** What every key on the dock is made of. The chosen one is a card, pulled up out of the hand. */
export function KeyFace({ on, icon, children, lit, count = 0, bare = false }: { on: boolean; icon: ReactNode; children: ReactNode; lit?: boolean; count?: number; bare?: boolean }) {
  return (
    <>
      {on && <motion.span layoutId="dock-card" aria-hidden transition={SPRING.card} className="absolute inset-x-0 -top-2 bottom-0 rounded-[0.7rem] bg-bone shadow-[0_0.5rem_1rem_-0.4rem_#000]" />}
      <span className={cn('relative flex flex-col items-center justify-center gap-1 transition-transform duration-300 ease-(--spring) md:flex-row md:gap-2', on && '-translate-y-1')}>
        <span className="relative transition-transform duration-300 ease-(--spring) group-hover:-translate-y-1 group-hover:scale-110 group-active:translate-y-0 group-active:scale-90">
          {icon}
          {lit && !on && <span role="img" aria-label="Someone’s in" className="lit absolute -right-1.5 -top-1 text-[0.95rem]" />}
          {count > 0 && <span className="absolute -right-2.5 -top-2 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-hearts px-1 text-[0.72rem] font-bold leading-none text-bone">{count > 9 ? '9+' : count}<span className="sr-only"> unread</span></span>}
        </span>
        <span className={cn('text-[0.75rem] font-semibold leading-none md:text-[0.97rem]', bare && 'md:sr-only')}>{children}</span>
      </span>
    </>
  )
}
export const keyLook = (on: boolean, bare = false) => cn('group relative flex min-w-0 flex-1 items-center justify-center rounded-[0.7rem] outline-offset-1 transition-colors md:flex-none', bare ? 'md:w-12' : 'md:px-4', on ? 'text-press' : 'text-mist hover:text-chalk')

export const DockMenu = DropdownMenu
