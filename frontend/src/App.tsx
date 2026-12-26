import { Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Header } from '@/components/layout/Header'
import { CovenLoader } from '@/components/mobius/Mobius'
import { Curtain } from '@/features/play/Curtain'
import { UploadChip } from '@/features/watch/UploadChip'
import { SignInPage, SignUpPage } from '@/pages/AuthPages'
import { InvitePage } from '@/pages/InvitePage'
import { LandingPage } from '@/pages/LandingPage'
import { RequireAuth } from '@/pages/RequireAuth'
import { useSmoothScroll } from '@/hooks/useSmoothScroll'
import { lazyChunk } from '@/lib/lazyChunk'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { PrivacyPage } from '@/pages/PrivacyPage'

/*
 * The hub is the whole app — the table, every activity — and a visitor
 * reading the landing page or typing a password needs none of it. Loaded on
 * its own, so those pages arrive in a fraction of the bytes; fetched quietly
 * while someone is signing in, so it is already here when they finish.
 */
const loadDashboard = () => import('@/pages/DashboardPage').then((module) => ({ default: module.DashboardPage }))
const DashboardPage = lazyChunk(loadDashboard)
const MusicRoom = lazyChunk(() => import('@/features/music/MusicRoom').then((module) => ({ default: module.MusicRoom })))
const ClubShell = lazyChunk(() => import('@/features/club/ClubShell').then((module) => ({ default: module.ClubShell })))
const HomePage = lazyChunk(() => import('@/pages/club/HomePage'))
const GamesPage = lazyChunk(() => import('@/pages/club/GamesPage'))
const CardPage = lazyChunk(() => import('@/pages/club/CardPage'))
const CommonsPage = lazyChunk(() => import('@/pages/club/CommonsPage'))

/** Pages outside the club: the front door, signing in, and privacy. Only these get the header. */
const OUTSIDE = ['/', '/signin', '/signup', '/privacy']

export default function App() {
  const { pathname } = useLocation()

  /* Inside a space is one fixed screen with controls at every edge: nothing
     scrolls, so an animation loop for scrolling would be battery for nothing. */
  const inSpace = /^\/dashboard\/./.test(pathname)
  useSmoothScroll(!inSpace)

  const signingIn = pathname === '/signin' || pathname === '/signup'
  useEffect(() => {
    if (!signingIn) return
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1200))
    idle(() => void loadDashboard().catch(() => undefined))
  }, [signingIn])

  return (
    <div className="relative min-h-svh">
      <Curtain />
      {OUTSIDE.includes(pathname) && <Header />}

      {/*
        The last line of defence.
        Any render error that gets past a feature's own boundary would
        otherwise unmount the entire application to a black page with no way
        back. Keyed on the path so navigating away clears it.
      */}
      <ErrorBoundary
        resetKey={pathname}
        fallback={(error, reset) => (
          <div className="grid min-h-svh place-items-center p-6">
            <div className="max-w-sm text-center">
              <h1 className="title title-l">
                Something broke on this screen
              </h1>
              <p className="mt-4 text-mist">
                {error.message || 'An unexpected error stopped the page from rendering.'}
              </p>
              <button
                type="button"
                onClick={reset}
                className="btn btn-ink mt-6"
              >
                Try again
              </button>
            </div>
          </div>
        )}
      >
      <Suspense fallback={<CovenLoader screen mood={inSpace ? 'room' : 'app'} />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        {/* Protected: everything nested here needs a signed-in user. */}
        <Route element={<RequireAuth />}>
          <Route path="/r/:code" element={<InvitePage />} />
          {/* Addresses from before spaces lived on Home and characters became cards. */}
          <Route path="/spaces" element={<Navigate to="/dashboard" replace />} />
          <Route path="/wardrobe" element={<Navigate to="/card" replace />} />
          {/* The music is above both, so it plays on while you change how you look. */}
          <Route element={<MusicRoom />}>
            <Route element={<ClubShell />}>
              <Route path="/dashboard" element={<HomePage />} />
              <Route path="/games" element={<GamesPage />} />
              <Route path="/card" element={<CardPage />} />
              <Route path="/commons" element={<CommonsPage />} />
            </Route>
            {/* Nested and dynamic: the space and the open activity are part of the address.
                One page draws both, so opening an activity keeps the space connected. */}
            <Route path="/dashboard/:roomId" element={<DashboardPage />}>
              <Route path=":activity" element={null} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      </ErrorBoundary>
      <UploadChip />
    </div>
  )
}
