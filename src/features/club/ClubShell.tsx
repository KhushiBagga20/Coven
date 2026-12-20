import { Suspense, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { LogOut } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { CommonsGlyph, GamesGlyph, HomeGlyph, SpacesGlyph, WardrobeGlyph } from '@/components/coven/glyphs'
import { Wordmark } from '@/components/coven/Wordmark'
import { CovenLoader } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { Portrait } from '@/features/avatar/Portrait'
import { CLUB } from '@/lib/routes'
import { cn } from '@/lib/utils'
import { useClubState } from './useClubState'

const TRAY = [
  { to: CLUB.home, label: 'Home', icon: HomeGlyph },
  { to: CLUB.spaces, label: 'Spaces', icon: SpacesGlyph },
  { to: CLUB.games, label: 'Games', icon: GamesGlyph },
  { to: CLUB.wardrobe, label: 'Wardrobe', icon: WardrobeGlyph },
  { to: CLUB.commons, label: 'Commons', icon: CommonsGlyph },
]

/** Each page's flat ground. The header and the page behind it share one colour. */
const GROUNDS: Record<string, string> = {
  [CLUB.home]: 'var(--color-peri)',
  [CLUB.spaces]: 'var(--color-butter)',
  [CLUB.games]: 'var(--color-lagoon)',
  [CLUB.wardrobe]: 'var(--color-lavender)',
  [CLUB.commons]: 'var(--color-mint)',
}
const DARK = new Set<string>([CLUB.games])

/**
 * The club around the spaces.
 *
 * A tray of five pieces instead of a sidebar: along the top on a desk, along
 * the bottom under a thumb. Spaces themselves are full-screen places and do
 * not use this.
 */
export function ClubShell() {
  const { user, signOut } = useAuth()
  const club = useClubState(user)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  /* Only moving between pages is a transition. Arriving is just the page. */
  const arrived = useRef(false)
  useEffect(() => {
    arrived.current = true
  }, [])
  const dark = DARK.has(pathname)
  const ground = GROUNDS[pathname] ?? 'var(--color-peri)'

  useEffect(() => {
    /* Braced: newer browsers return a promise here, and an effect may not. */
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className={cn('min-h-svh transition-colors duration-500', dark ? 'text-chalk' : 'day')} style={{ backgroundColor: ground }}>
      <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-chalk">
        Skip to the page
      </a>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-[120] flex items-center justify-between px-4 pt-4 md:px-8 md:pt-5">
        <Link to={CLUB.home} className="pointer-events-auto rounded-xl text-[1.9rem] leading-none md:text-[2.15rem]">
          <Wordmark loop={dark ? 'var(--color-butter)' : 'var(--color-paper)'} shade={dark ? 'var(--color-teal)' : 'var(--color-cobalt)'} />
        </Link>

        <nav
          aria-label="Club"
          className="pointer-events-auto fixed inset-x-3 bottom-3 z-[120] flex justify-between gap-1 rounded-[1.7rem] bg-ink p-1.5 shadow-[0_0.3rem_0_0_#0d102c] md:inset-x-auto md:bottom-auto md:left-1/2 md:top-5 md:-translate-x-1/2 md:justify-start"
        >
          {TRAY.map(({ to, label, icon: Glyph }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.35rem] px-2 text-[0.75rem] font-medium transition-colors focus-visible:outline-butter md:min-h-11 md:flex-none md:flex-row md:gap-2 md:px-3.5 md:text-[0.9rem]',
                  isActive ? 'text-ink' : 'text-[#c9cff0] hover:text-chalk',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tray" className="absolute inset-0 rounded-[1.35rem] bg-butter" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                  <Glyph className="relative size-[1.35rem]" />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {user && club.me && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label={`${user.name}: your menu`} className="pointer-events-auto rounded-[34%] transition-transform hover:-rotate-3 hover:scale-105">
              <Portrait avatar={club.me} className="size-12" ground="var(--color-butter)" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={10} className="day z-[160] min-w-60 rounded-[1.5rem] bg-paper p-2 shadow-[0.5rem_0.5rem_0_0_rgb(27_32_80/0.22)]">
                <div className="px-3.5 pb-2.5 pt-2">
                  <p className="font-semibold">{user.name}</p>
                  <p className="truncate text-[0.85rem] text-ink-soft">{user.email}</p>
                </div>
                <DropdownMenu.Item onSelect={() => navigate(CLUB.wardrobe)} className="flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 font-medium outline-none data-[highlighted]:bg-lilac">
                  <WardrobeGlyph className="size-4.5" /> Change your look
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  disabled={leaving}
                  onSelect={async () => {
                    setLeaving(true)
                    await signOut()
                    navigate('/')
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2.5 font-medium outline-none data-[highlighted]:bg-lilac"
                >
                  <LogOut aria-hidden className="size-4.5" /> Sign out
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </header>

      <motion.main id="page" key={pathname} initial={arrived.current ? { opacity: 0, y: 14 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }} className={pathname === CLUB.wardrobe ? undefined : 'pb-28 md:pb-0'}>
        <Suspense fallback={<CovenLoader mood="app" className="min-h-svh bg-transparent text-current" />}>
          <Outlet context={club} />
        </Suspense>
      </motion.main>
    </div>
  )
}
