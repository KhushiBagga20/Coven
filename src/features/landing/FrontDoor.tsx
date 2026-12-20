import { Suspense } from 'react'
import { Link } from 'react-router-dom'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { Grain } from '@/components/coven/Pieces'
import { useAuth } from '@/features/auth/AuthContext'
import { decodeAvatar, defaultAvatar } from '@/features/avatar/codec'
import { Standing } from '@/features/avatar/Portrait'
import { findTheme } from '@/features/dashboard/hub/themes'
import { usePageVisible } from '@/hooks/usePageVisible'
import { usePointerTilt } from '@/hooks/usePointerTilt'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lazyChunk } from '@/lib/lazyChunk'
import { canRender3D } from '@/lib/webgl'

const Clubhouse = lazyChunk(() => import('@/features/dashboard/hub/Clubhouse'))

/** The regulars: the same five on every visit. They are drawings, not members. */
export const REGULARS = ['c1.4190110203a1030a4b02213101', 'c1.10214a1514a10210008a21210300', 'c1.2271203b061005030008a10011', 'c1.51a0241211200b2a65050213', 'c1.0062124325050702300a3322'].map(
  (code, i) => ({ id: `regular-${i}`, avatar: decodeAvatar(code.slice(0, 25)) ?? defaultAvatar(`regular-${i}`) }),
)

export function FrontDoor() {
  const { user } = useAuth()
  const tilt = usePointerTilt()
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const flat = (
    <div className="flex h-full items-end justify-center gap-4 pb-10">
      {REGULARS.slice(0, 3).map(({ id, avatar }) => <Standing key={id} avatar={avatar} className="h-4/5" />)}
    </div>
  )
  return (
    <section className="day relative isolate flex min-h-[max(42rem,100svh)] flex-col overflow-hidden bg-butter">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" aria-hidden className="absolute inset-0 -z-20 size-full" fill="#f3d676">
        <path d="M0 0H144V144H0zM288 0H432V144H288zM576 0H720V144H576zM864 0H1008V144H864zM1152 0H1296V144H1152zM144 144H288V288H144zM432 144H576V288H432zM720 144H864V288H720zM1008 144H1152V288H1008zM1296 144H1440V288H1296zM0 288H144V432H0zM288 288H432V432H288zM576 288H720V432H576zM864 288H1008V432H864zM1152 288H1296V432H1152zM144 432H288V576H144zM432 432H576V576H432zM720 432H864V576H720zM1008 432H1152V576H1008zM1296 432H1440V576H1296z" />
      </svg>
      <div className="relative z-10 px-5 pt-28 text-center md:pt-30">
        <h1 className="font-poster mx-auto max-w-[13ch] text-[clamp(3rem,9.2vw,8.6rem)]">A clubhouse for your people</h1>
        <p className="mx-auto mt-5 max-w-[48ch] text-[1.1rem]">Make a space, dress a character, and pull up a chair. Play, watch, listen and study with everyone at the same table.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={user ? '/dashboard' : '/?signup'} className="piece piece-cobalt inline-flex min-h-14 items-center rounded-[1.4rem] px-8 text-[1.1rem] font-semibold">{user ? 'Go to your table' : 'Make a space'}</Link>
          {!user && <Link to="/?signin" className="piece piece-cream inline-flex min-h-14 items-center rounded-[1.4rem] px-7 text-[1.1rem] font-semibold">Sign in</Link>}
        </div>
      </div>
      <div aria-hidden className="relative -mt-10 min-h-[22rem] flex-1 md:-mt-24">
        <div className="absolute inset-0">
          {canRender3D() ? (
            <ModelBoundary fallback={flat}>
              <Suspense fallback={null}>
                <Clubhouse sitters={REGULARS} theme={findTheme('afternoon')} tilt={tilt} still={reduced || !visible} clear={0} lamp={false} />
              </Suspense>
            </ModelBoundary>
          ) : (
            flat
          )}
        </div>
      </div>
      <Grain className="-z-10" />
    </section>
  )
}
