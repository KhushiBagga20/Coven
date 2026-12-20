import { Suspense, useEffect, useState } from 'react'
import { DoorOpen, Home, LogOut, Shapes, Shirt, SquareStack, UserRound } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { CovenLoader } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { Portrait } from '@/features/avatar/Portrait'
import { CLUB } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useClubState } from './useClubState'

const PAGES = [
  { to: CLUB.home, label: 'Home', icon: Home },
  { to: CLUB.spaces, label: 'Spaces', icon: SquareStack },
  { to: CLUB.games, label: 'Games', icon: Shapes },
  { to: CLUB.wardrobe, label: 'Wardrobe', icon: Shirt },
  { to: CLUB.commons, label: 'Commons', icon: DoorOpen },
]

export const menuItem = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 font-medium outline-none data-[highlighted]:bg-chalk data-[highlighted]:text-void data-[disabled]:opacity-45'
export const menuBox = 'arrive z-[190] min-w-60 rounded-[0.9rem] border-[1.5px] border-chalk bg-deep p-1.5'

/** The club around the spaces: one masthead, one ruled line, and the page. */
export function ClubShell() {
  const { user, signOut } = useAuth()
  const club = useClubState(user)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    /* Braced: newer browsers return a promise here, and an effect may not. */
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-svh bg-void">
      <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[200] focus:rounded-full focus:bg-chalk focus:px-5 focus:py-3 focus:text-void">
        Skip to the page
      </a>

      <header className="sticky top-0 z-[120] border-b-[1.5px] border-chalk bg-void">
        <div className="sheet flex h-(--bar) items-center justify-between gap-6">
          <Link to={CLUB.home} aria-label="Coven, home" className="rounded-lg text-[1.75rem]">
            <Wordmark />
          </Link>
          <nav aria-label="Club" className="hidden self-stretch min-[900px]:flex">
            {PAGES.map(({ to, label }) => (
              <NavLink key={to} to={to} end className={({ isActive }) => cn('relative flex items-center px-4 font-semibold transition-colors', isActive ? 'text-chalk after:absolute after:inset-x-4 after:-bottom-px after:h-1 after:bg-ultra' : 'text-mist hover:text-chalk')}>
                {label}
              </NavLink>
            ))}
          </nav>
          {user && club.me && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger className="flex items-center gap-2.5 rounded-full outline-offset-4">
                <span className="hidden font-semibold sm:block">{user.name}</span>
                <Portrait avatar={club.me} className="size-10" />
                <span className="sr-only">Your menu</span>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={10} className={menuBox}>
                  <p className="truncate px-3 pb-2 pt-1.5 text-[0.95rem] text-mist">{user.email}</p>
                  <DropdownMenu.Item onSelect={() => navigate(CLUB.wardrobe)} className={menuItem}><UserRound aria-hidden className="size-5" /> Change your look</DropdownMenu.Item>
                  <DropdownMenu.Item
                    disabled={leaving}
                    onSelect={async () => {
                      setLeaving(true)
                      await signOut()
                      navigate('/')
                    }}
                    className={menuItem}
                  >
                    <LogOut aria-hidden className="size-5" /> Sign out
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
        </div>
      </header>

      <nav aria-label="Club" className="fixed inset-x-0 bottom-0 z-[120] flex border-t-[1.5px] border-chalk bg-void pb-[env(safe-area-inset-bottom)] min-[900px]:hidden">
        {PAGES.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => cn('flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[0.78rem] font-semibold', isActive ? 'bg-chalk text-void' : 'text-mist')}>
            <Icon aria-hidden className="size-[1.35rem]" strokeWidth={1.8} /> {label}
          </NavLink>
        ))}
      </nav>

      <main id="page" key={pathname} className={pathname === CLUB.wardrobe ? undefined : 'pb-24 min-[900px]:pb-0'}>
        <Suspense fallback={<CovenLoader mood="app" className="min-h-[70svh]" />}>
          <Outlet context={club} />
        </Suspense>
      </main>
    </div>
  )
}
