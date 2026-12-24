import { useSearchParams } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { AuthModal } from '@/features/landing/components/AuthModal'
import { FrontDoor } from '@/features/landing/FrontDoor'
import { RabbitHole } from '@/features/landing/RabbitHole'
import { Activities, LastCall, Questions, Shelf, YourCard } from '@/features/landing/Tour'
import { Ribbon } from '@/features/play/Ribbon'

/** The front door: who it's for, what goes on, who you could be, and the way in. */
export function LandingPage() {
  /*
   * Which auth panel is open lives in the address, not in state. The header is
   * shared by every route and cannot reach in here; a query parameter is the
   * one channel both already have, and it comes with the back button for free.
   */
  const [params, setParams] = useSearchParams()
  const authMode = params.has('signup') ? 'signup' : params.has('signin') ? 'signin' : null

  const closeAuth = () => {
    const next = new URLSearchParams(params)
    next.delete('signin')
    next.delete('signup')
    setParams(next, { replace: true })
  }

  return (
    <>
      <a href="#inside" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-[0.9rem] focus:bg-chalk focus:px-5 focus:py-3 focus:text-void">
        Skip to what’s inside
      </a>
      <main>
        <FrontDoor />
        <Ribbon items={GAMES.map((game) => game.title)} />
        <Activities />
        <Shelf />
        <RabbitHole />
        <YourCard />
        <Questions />
      </main>
      <LastCall />
      {authMode && <AuthModal mode={authMode} onClose={closeAuth} />}
    </>
  )
}
