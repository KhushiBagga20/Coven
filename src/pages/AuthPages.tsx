import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { Grain, Hills, Piece } from '@/components/coven/Pieces'
import { useAuth } from '@/features/auth/AuthContext'
import { AuthForm } from '@/features/auth/components/AuthForm'
import { useEntrance } from '@/features/transition/EntranceContext'

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="day relative isolate grid min-h-svh place-items-center overflow-hidden bg-lavender px-5 pb-40 pt-28">
      <Hills className="absolute inset-x-0 bottom-0 -z-10 h-[48svh] w-full" height={520} fields={[
        { top: 150, lit: 'var(--color-mint)', dark: 'var(--color-teal)', phase: 2, columns: 18, rows: 6, wave: 44 },
        { top: 310, lit: 'var(--color-peri)', dark: 'var(--color-cobalt)', phase: 4.6, columns: 15, rows: 5, wave: 24 },
      ]}>
        <Piece kind="queen" x={250} y={300} tone="butter" scale={1.5} />
        <Piece kind="knight" x={1190} y={300} tone="plum" scale={1.6} />
        <Piece kind="pawn" x={1060} y={340} tone="cream" scale={1.1} />
      </Hills>
      <Grain className="-z-10" />
      {children}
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
      <AuthForm
        mode="signin"
        onSubmit={async ({ email, password }) => {
          await signIn({ email, password })
          arrive()
        }}
      />
    </AuthLayout>
  )
}

export function SignUpPage() {
  const { signUp } = useAuth()
  const arrive = useArrive()
  return (
    <AuthLayout>
      <AuthForm
        mode="signup"
        onSubmit={async (input) => {
          await signUp(input)
          arrive()
        }}
      />
    </AuthLayout>
  )
}
