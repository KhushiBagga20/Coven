import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { Print } from '@/components/coven/Print'
import { useAuth } from '@/features/auth/AuthContext'
import { AuthForm } from '@/features/auth/components/AuthForm'
import { useEntrance } from '@/features/transition/EntranceContext'

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="sheet grid min-h-[calc(100svh-var(--bar))] items-center gap-12 py-10 lg:grid-cols-[1fr_1.15fr]">
      <div className="mx-auto w-full max-w-md">{children}</div>
      <Print name="page-commons" className="hidden h-[min(42rem,78svh)] lg:block" eager />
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
