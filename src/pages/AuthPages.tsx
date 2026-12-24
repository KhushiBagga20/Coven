import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { useAuth } from '@/features/auth/AuthContext'
import { AuthForm } from '@/features/auth/components/AuthForm'
import { CourtCard } from '@/features/deck/CourtCard'
import { Board } from '@/features/play/Board'
import type { CSSVars } from '@/lib/utils'
import { useEntrance } from '@/features/transition/EntranceContext'

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate overflow-x-clip">
      <Board />
      <div className="sheet grid min-h-svh items-center gap-12 pb-10 pt-24 lg:grid-cols-[1fr_1.15fr]">
      <div className="mx-auto w-full max-w-md">{children}</div>
      <div aria-hidden className="hidden lg:block"><div className="fan h-[30rem] w-full [--card:13.5rem] [--n:3] [--spread:14deg]">{GAMES.slice(1, 4).map((game, i) => <span key={game.id} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={game.court} /></span></span>)}</div></div>
      </div>
    </main>
  )
}

/** Back to the invite you followed, if that is how you got here; otherwise home. */
function useArrive() {
  const { play } = useEntrance()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: unknown } | null)?.from
  return () => {
    play()
    navigate(typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/dashboard', { replace: true })
  }
}

export function SignInPage() {
  const { signIn } = useAuth()
  const arrive = useArrive()
  return (
    <AuthLayout>
      <AuthForm mode="signin" onSubmit={async ({ email, password }) => { await signIn({ email, password }); arrive() }} />
    </AuthLayout>
  )
}

export function SignUpPage() {
  const { signUp } = useAuth()
  const arrive = useArrive()
  return (
    <AuthLayout>
      <AuthForm mode="signup" onSubmit={async (input) => { await signUp(input); arrive() }} />
    </AuthLayout>
  )
}
