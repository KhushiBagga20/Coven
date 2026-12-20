import { Link, useLocation } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { useAuth } from '@/features/auth/AuthContext'
import { avatarFor } from '@/features/avatar/codec'
import { Portrait } from '@/features/avatar/Portrait'

/** The masthead on the pages outside the club: the landing page and signing in. */
export function Header() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const landing = pathname === '/'
  return (
    <header className="sticky top-0 z-[130] border-b-[1.5px] border-chalk bg-void">
      <div className="sheet flex h-(--bar) items-center justify-between gap-4">
        <Link to="/" aria-label="Coven" className="rounded-lg text-[1.75rem]"><Wordmark /></Link>
        {user ? (
          <Link to="/dashboard" className="btn btn-small pl-1.5"><Portrait avatar={avatarFor(user.id, user.avatar)} className="size-8" /> Go in</Link>
        ) : (
          <nav aria-label="Account" className="flex items-center gap-2">
            {/* On the landing page these open a panel over it instead of leaving. */}
            <Link to={landing ? '/?signin' : '/signin'} className="btn btn-small btn-quiet">Sign in</Link>
            <Link to={landing ? '/?signup' : '/signup'} className="btn btn-small btn-ink">Join</Link>
          </nav>
        )}
      </div>
    </header>
  )
}
