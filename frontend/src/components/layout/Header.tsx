import { Link, useLocation } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { useAuth } from '@/features/auth/AuthContext'
import { lookFor } from '@/features/people/look'
import { Face } from '@/features/people/Face'

/** The masthead on the pages outside the club: the landing page and signing in. */
export function Header() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const landing = pathname === '/'
  return (
    <header className="absolute inset-x-0 top-0 z-[130]">
      <div className="sheet flex h-18 max-w-none items-center justify-between gap-4">
        {/* The landing page already says it, rather larger. */}
        {!landing && <Link to="/" aria-label="Coven" className="flex rounded-lg text-[1.5rem]"><Wordmark /></Link>}
        {user ? (
          !landing && <Link to="/dashboard" className="btn btn-small ml-auto pl-1.5"><Face look={lookFor(user.id, user.avatar)} className="size-8" /> Go in</Link>
        ) : (
          <nav aria-label="Account" className="ml-auto flex items-center gap-2">
            {/* On the landing page these open a panel over it instead of leaving. */}
            <Link to={landing ? '/?signin' : '/signin'} className="btn btn-small btn-quiet">Sign in</Link>
            <Link to={landing ? '/?signup' : '/signup'} className="btn btn-small">Join</Link>
          </nav>
        )}
      </div>
    </header>
  )
}
