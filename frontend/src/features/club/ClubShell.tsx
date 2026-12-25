import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { CovenLoader } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { Board } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'
import { CLUB } from '@/lib/routes'
import { ClubDock } from './ClubDock'
import { useClubState } from './useClubState'

/** Everything around the spaces: the board, one page on it, and the dock. */
export function ClubShell() {
  const { user } = useAuth()
  const club = useClubState(user)
  const { pathname } = useLocation()

  useEffect(() => {
    /* Braced: newer browsers return a promise here, and an effect may not. */
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="relative isolate min-h-svh bg-void">
      <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[200] focus:rounded-[0.75rem] focus:bg-chalk focus:px-5 focus:py-3 focus:text-void">Skip to the page</a>
      <Board className="fixed" />
      {/* Making yourself has a way back there instead. */}
      {pathname !== CLUB.card && <Go to="/" aria-label="Coven, the front page" className="absolute left-4 top-5 z-60 rounded-lg text-[1.35rem] sm:left-7 sm:top-7"><Wordmark /></Go>}
      <main id="page" key={pathname} className="pb-(--tabs)">
        <Suspense fallback={<CovenLoader mood="app" className="min-h-[70svh]" />}>
          <Outlet context={club} />
        </Suspense>
      </main>
      <ClubDock />
    </div>
  )
}
