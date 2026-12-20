import { lazy, Suspense, useState, type ReactNode } from 'react'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import { canRender3D } from '@/lib/webgl'
import { MobiusFlat } from './MobiusFlat'
import { MOBIUS_TONES, type MobiusTone } from './palette'

const MobiusScene = lazy(() => import('./MobiusScene'))

/**
 * COVEN's one symbol for "working on it".
 *
 * Three sizes of the same idea. `Mobius` is the object. `CovenLoader` is the
 * object with a line under it, for a screen or a panel that is on its way.
 * `MobiusMark` is a tiny one for inside a button or a list.
 *
 * The flat version draws on the very first frame and the lit one takes over
 * when it has loaded, so there is never a blank moment waiting for the loader.
 */
export function Mobius({ tone = 'night', size = 200, className }: { tone?: MobiusTone; size?: number | string; className?: string }) {
  const still = usePrefersReducedMotion()
  const [ready, setReady] = useState(false)
  const colours = MOBIUS_TONES[tone]
  const flat = <MobiusFlat colours={colours} still={still} />

  return (
    <div aria-hidden className={cn('relative aspect-square', className)} style={{ width: size }}>
      {!ready && <div className="absolute inset-0">{flat}</div>}
      {canRender3D() && (
        <ModelBoundary fallback={flat}>
          <Suspense fallback={null}>
            <div className={cn('absolute inset-0 transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0')}>
              <MobiusScene colours={colours} still={still} onReady={() => setReady(true)} />
            </div>
          </Suspense>
        </ModelBoundary>
      )}
    </div>
  )
}

const MOODS = {
  app: { tone: 'day', ground: 'bg-peri text-ink', line: 'Finding your coat…', size: 'min(58vmin, 22rem)' },
  room: { tone: 'night', ground: 'bg-void text-chalk', line: 'Pulling up a chair…', size: 'min(52vmin, 19rem)' },
  studio: { tone: 'day', ground: 'bg-lavender text-ink', line: 'Opening the wardrobe…', size: 'min(46vmin, 17rem)' },
  game: { tone: 'board', ground: 'text-chalk', line: 'Setting out the pieces…', size: 'min(46vmin, 17rem)' },
  content: { tone: 'night', ground: 'text-current', line: 'One moment…', size: '7.5rem' },
} as const satisfies Record<string, { tone: MobiusTone; ground: string; line: string; size: string }>

export function CovenLoader({
  mood = 'content',
  line,
  tone,
  screen = false,
  className,
}: {
  mood?: keyof typeof MOODS
  /** What is actually being waited for, when it is worth saying. */
  line?: ReactNode
  tone?: MobiusTone
  /** Fill the window, for whole pages. Otherwise it fills whatever it is in. */
  screen?: boolean
  className?: string
}) {
  const look = MOODS[mood]
  return (
    <div role="status" aria-live="polite" className={cn('flex flex-col items-center justify-center gap-1', look.ground, screen ? 'fixed inset-0 z-[150]' : 'h-full min-h-40 w-full', className)}>
      <Mobius tone={tone ?? look.tone} size={look.size} />
      <p className={cn(mood === 'content' ? 'text-[0.9rem] font-medium opacity-80' : 'font-poster text-[clamp(1.25rem,3vw,1.75rem)]')}>{line ?? look.line}</p>
    </div>
  )
}

/** The loop at the size of a letter. Drawn, not rendered, so a list can have ten. */
export function MobiusMark({ className, label }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 48 28" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn('mobius-mark h-[1em] w-auto shrink-0', className)} fill="none" strokeLinecap="round">
      <path d="M24 14C18 4 4 3 4 14s14 10 20 0 20-11 20 0-14 10-20 0Z" stroke="currentColor" strokeWidth="6" opacity="0.28" />
      <path d="M24 14C18 4 4 3 4 14s14 10 20 0 20-11 20 0-14 10-20 0Z" stroke="currentColor" strokeWidth="6" pathLength="100" strokeDasharray="30 70" />
    </svg>
  )
}
