import { Link, useLocation } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { useAuth } from '@/features/auth/AuthContext'
import { avatarFor } from '@/features/avatar/codec'
import { Portrait } from '@/features/avatar/Portrait'

/** The bar over the pages outside the club: the landing page and signing in. */
export function Header() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const landing = pathname === '/'

  return (
    <header className="day absolute inset-x-0 top-0 z-[130] flex items-center justify-between gap-4 px-5 pt-4 md:px-9 md:pt-6">
      <Link to="/" className="rounded-xl text-[2rem] leading-none md:text-[2.5rem]">
        <Wordmark loop="var(--color-paper)" />
      </Link>
      {user ? (
        <Link to="/dashboard" className="piece piece-ink flex min-h-12 items-center gap-2.5 rounded-[1.2rem] py-1 pl-1.5 pr-5 font-semibold">
          <Portrait avatar={avatarFor(user.id, user.avatar)} className="size-9" /> Go in
        </Link>
      ) : (
        <nav aria-label="Account" className="flex items-center gap-1.5 sm:gap-3">
          {/* On the landing page these open a panel over it instead of leaving. */}
          <Link to={landing ? '/?signin' : '/signin'} className="flex min-h-11 items-center rounded-full px-4 font-semibold hover:underline">Sign in</Link>
          <Link to={landing ? '/?signup' : '/signup'} className="piece piece-ink flex min-h-11 items-center rounded-[1.1rem] px-5 font-semibold">Join</Link>
        </nav>
      )}
    </header>
  )
}
