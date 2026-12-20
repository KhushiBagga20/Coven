import { lazy, Suspense, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { Grain } from '@/components/coven/Pieces'
import { CovenLoader, MobiusMark } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { encodeAvatar, randomAvatar } from '@/features/avatar/codec'
import type { EmoteCue } from '@/features/avatar/Folk'
import { EMOTES, type Avatar, type Field } from '@/features/avatar/options'
import { Standing } from '@/features/avatar/Portrait'
import { RailView } from '@/features/avatar/studio/Rails'
import { SHELVES } from '@/features/avatar/studio/shelves'
import { useClub } from '@/features/club/useClubState'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import { canRender3D } from '@/lib/webgl'

const Mirror = lazy(() => import('@/features/avatar/studio/Mirror'))

/**
 * The wardrobe.
 *
 * What you click is on the figure in the next frame, because the figure is
 * drawn from the same object the click changes. Nothing is saved until you say
 * so; then it goes to the account and, through presence, to everyone you are
 * standing with.
 */
export default function WardrobePage() {
  const { me } = useClub()
  return me ? <Studio saved={me} /> : null
}

function Studio({ saved }: { saved: Avatar }) {
  const { saveAvatar, user } = useAuth()
  const reduced = usePrefersReducedMotion()
  const [draft, setDraft] = useState(saved)
  const [past, setPast] = useState<Avatar[]>([])
  const [shelf, setShelf] = useState(SHELVES[0]!.id)
  const [cue, setCue] = useState<EmoteCue | null>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'account' | 'device'>('idle')
  const turn = useRef(0)
  const drag = useRef<number | null>(null)

  const changed = encodeAvatar(draft) !== encodeAvatar(saved)
  const play = (id: number) => setCue({ id, key: Date.now() })

  const wear = useCallback((next: Avatar) => {
    setDraft((current) => {
      setPast((history) => [...history.slice(-29), current])
      return next
    })
    setState('idle')
  }, [])

  const pick = (field: Field, value: number) => {
    wear({ ...draft, [field]: value })
    if (field === 'emote') play(value)
  }

  async function save() {
    setState('saving')
    const where = await saveAvatar(encodeAvatar(draft))
    setState(where)
    play(EMOTES.indexOf('Cheer'))
    if (!reduced) {
      const { default: confetti } = await import('canvas-confetti')
      void confetti({ particleCount: 70, spread: 75, startVelocity: 38, origin: { x: 0.32, y: 0.5 }, colors: ['#f8df8b', '#98a5ea', '#68b9b3', '#fcf8ec', '#f2a9c4'], disableForReducedMotion: true })
    }
  }

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = event.clientX
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current === null) return
    turn.current += (event.clientX - drag.current) * 0.011
    drag.current = event.clientX
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    turn.current += event.key === 'ArrowLeft' ? -0.45 : 0.45
  }

  const current = SHELVES.find((entry) => entry.id === shelf) ?? SHELVES[0]!
  const note = state === 'account' ? 'Saved. That’s you now, everywhere.' : state === 'device' ? 'Saved on this device. The server couldn’t take it, so other devices won’t see it yet.' : null

  return (
    <div className="lg:grid lg:h-svh lg:min-h-[42rem] lg:grid-cols-[minmax(0,1fr)_minmax(26rem,34rem)]">
      <section className="relative isolate flex h-[62svh] flex-col overflow-hidden lg:h-full">
        <span aria-hidden className="absolute left-1/2 top-[16%] -z-10 aspect-square w-[min(78%,38rem)] -translate-x-1/2 rounded-full bg-lilac" />
        <span aria-hidden className="board absolute inset-x-0 bottom-0 -z-10 h-[27%] origin-bottom [transform:perspective(500px)_rotateX(38deg)_scaleX(1.5)]" style={{ ['--board-a' as string]: 'var(--color-lavender-deep)', ['--board-b' as string]: 'var(--color-lilac)', ['--square' as string]: '4.5rem' }} />
        <Grain className="-z-10" />
        <h1 className="font-poster px-5 pt-22 text-[clamp(2.6rem,6.4vw,6.2rem)] md:px-9 md:pt-28">
          Who are you<br />tonight?
        </h1>

        <div
          role="group"
          aria-label={`${user?.name ?? 'You'}, in 3D. Drag, or use the left and right arrow keys, to turn.`}
          tabIndex={0}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKey}
          className="absolute inset-x-0 bottom-0 top-[14%] cursor-grab touch-pan-y active:cursor-grabbing lg:top-[18%]"
        >
          {canRender3D() ? (
            <ModelBoundary fallback={<Standing avatar={draft} className="absolute inset-x-0 bottom-20 mx-auto h-3/5" />}>
              <Suspense fallback={<CovenLoader mood="studio" className="bg-transparent" />}>
                <Mirror avatar={draft} cue={cue} turn={turn} />
              </Suspense>
            </ModelBoundary>
          ) : (
            <Standing avatar={draft} className="absolute inset-x-0 bottom-20 mx-auto h-3/5" />
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-2.5 px-4 [&>*]:pointer-events-auto">
          <button type="button" onClick={() => wear({ ...randomAvatar(), pose: draft.pose, idle: draft.idle, emote: draft.emote })} className="piece piece-cream min-h-12 rounded-[1.2rem] px-5 font-semibold">Surprise me</button>
          <button type="button" onClick={() => play(draft.emote)} className="piece piece-cream min-h-12 rounded-[1.2rem] px-5 font-semibold">{EMOTES[draft.emote]}</button>
          <button
            type="button"
            disabled={past.length === 0}
            onClick={() => {
              setDraft(past.at(-1)!)
              setPast(past.slice(0, -1))
              setState('idle')
            }}
            className="piece piece-cream min-h-12 rounded-[1.2rem] px-5 font-semibold disabled:opacity-45"
          >
            Undo
          </button>
        </div>
      </section>

      <section aria-label="Wardrobe" className="relative flex min-h-0 flex-col bg-paper lg:rounded-l-[2.5rem] lg:pt-22">
        <div role="tablist" aria-label="Shelves" className="scrollbar-none flex shrink-0 gap-1 overflow-x-auto px-4 pb-3 pt-4 md:px-6 lg:flex-wrap">
          {SHELVES.map((entry) => (
            <button key={entry.id} type="button" role="tab" id={`tab-${entry.id}`} aria-selected={entry.id === shelf} aria-controls="shelf" onClick={() => setShelf(entry.id)} className={cn('min-h-11 shrink-0 rounded-full px-3.5 font-semibold transition-colors', entry.id === shelf ? 'bg-cobalt text-chalk' : 'hover:bg-lilac')}>
              {entry.label}
            </button>
          ))}
        </div>

        <div id="shelf" role="tabpanel" aria-labelledby={`tab-${shelf}`} data-lenis-prevent className="flex min-h-0 flex-1 flex-col gap-8 px-5 pb-8 pt-3 md:px-7 lg:overflow-y-auto">
          {!canRender3D() && (
            <p className="rounded-[1.3rem] bg-cream px-5 py-4 text-[0.95rem]">This browser can’t draw in 3D, so you’re seeing a simple version of yourself. Everything you pick is still saved, and friends whose browsers can will see all of it.</p>
          )}
          {current.rails.map((rail) => <RailView key={rail.field} rail={rail} avatar={draft} onPick={pick} />)}
        </div>

        <div className="sticky bottom-0 z-10 flex shrink-0 items-center gap-4 bg-paper px-5 pb-27 pt-4 md:px-7 md:pb-4">
          <p role="status" className="min-w-0 flex-1 text-[0.95rem] font-medium">{note ?? (changed ? 'Not saved yet.' : 'This is how everyone sees you.')}</p>
          <button type="button" disabled={!changed || state === 'saving'} onClick={() => void save()} className="piece piece-butter flex min-h-13 items-center gap-2.5 rounded-[1.3rem] px-8 text-[1.08rem] font-semibold disabled:opacity-50">
            {state === 'saving' && <MobiusMark />}
            {state === 'saving' ? 'Saving…' : 'Wear this'}
          </button>
        </div>
      </section>
    </div>
  )
}
