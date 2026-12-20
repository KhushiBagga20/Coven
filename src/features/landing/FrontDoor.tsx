import { Suspense } from 'react'
import { Link } from 'react-router-dom'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { Print } from '@/components/coven/Print'
import { useAuth } from '@/features/auth/AuthContext'
import { findTheme } from '@/features/dashboard/hub/themes'
import { usePageVisible } from '@/hooks/usePageVisible'
import { usePointerTilt } from '@/hooks/usePointerTilt'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lazyChunk } from '@/lib/lazyChunk'
import { canRender3D } from '@/lib/webgl'
import { REGULARS } from './regulars'

const TableScene = lazyChunk(() => import('@/features/dashboard/hub/TableScene'))

/** The first thing anybody sees: the table, with people at it. */
export function FrontDoor() {
  const { user } = useAuth()
  const tilt = usePointerTilt()
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const picture = <Print name="space-friends-0" className="size-full rounded-none after:hidden" eager />
  return (
    <section className="relative flex min-h-[calc(100svh-var(--bar))] flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="sheet z-10 flex flex-col justify-center pb-6 pt-12 lg:mr-0 lg:max-w-none lg:pb-16 lg:pl-[max(3rem,calc((100vw-86rem)/2+3rem))] lg:pr-0">
        <h1 className="title title-xl">A clubhouse for your people</h1>
        <p className="mt-6 max-w-[38ch] text-[1.2rem] text-mist">Make a space, dress a character, and pull up a chair. Play, watch, listen and study at the same table, wherever everyone is.</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link to={user ? '/dashboard' : '/?signup'} className="btn btn-blue min-h-14 px-8 text-[1.1rem]">{user ? 'Go to your table' : 'Take a seat'}</Link>
          {!user && <Link to="/?signin" className="btn min-h-14 px-7 text-[1.1rem]">Sign in</Link>}
        </div>
      </div>
      <div aria-hidden className="relative min-h-[24rem] flex-1">
        <div className="absolute inset-0 lg:-left-[4%]">
          {canRender3D() ? (
            <ModelBoundary fallback={picture}>
              <Suspense fallback={null}>
                <TableScene sitters={REGULARS} theme={findTheme('blue')} tilt={tilt} still={reduced || !visible} />
              </Suspense>
            </ModelBoundary>
          ) : picture}
        </div>
      </div>
    </section>
  )
}
