import { Suspense, useEffect } from 'react'
import { IdCard } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { CovenLoader } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { Board } from '@/features/play/Board'
import { CLUB } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { PAGES, Rail } from './Rail'
import { useClubState } from './useClubState'

/** Everything around the spaces: the rail, and one page beside it. */
export function ClubShell() {
  const { user } = useAuth()
  const club = useClubState(user)
  const { pathname } = useLocation()

  useEffect(() => {
    /* Braced: newer browsers return a promise here, and an effect may not. */
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="relative isolate min-h-svh bg-void min-[900px]:pl-(--rail)">
      <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[200] focus:rounded-[0.9rem] focus:bg-chalk focus:px-5 focus:py-3 focus:text-void">Skip to the page</a>
      <Board live={false} className="opacity-60" />
      <Rail rooms={club.rooms} />
      <nav aria-label="Coven" className="fixed inset-x-0 bottom-0 z-[120] flex h-(--tabs) gap-1 bg-abyss px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 min-[900px]:hidden">
        {[...PAGES, { to: CLUB.card, label: 'You', icon: IdCard }].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => cn('mb-1.5 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[0.9rem] text-[0.8rem] font-semibold', isActive ? 'bg-elevated text-chalk' : 'text-dusk')}>
            <Icon aria-hidden className="size-[1.35rem]" strokeWidth={2} />{label}
          </NavLink>
        ))}
      </nav>
      <main id="page" key={pathname} className="pb-(--tabs)">
        <Suspense fallback={<CovenLoader mood="app" className="min-h-[70svh]" />}>
          <Outlet context={club} />
        </Suspense>
      </main>
    </div>
  )
}
