import { lazy, Suspense, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { ModelBoundary } from '@/components/background/ModelBoundary'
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
      void confetti({ particleCount: 50, spread: 75, startVelocity: 38, origin: { x: 0.32, y: 0.5 }, colors: ['#2331d6', '#e4452a', '#eca62c', '#16130f', '#f9f2de'], disableForReducedMotion: true })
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
    <div className="lg:grid lg:h-[calc(100svh-var(--bar)-1.5px)] lg:min-h-[40rem] lg:grid-cols-[minmax(0,1fr)_minmax(27rem,36rem)]">
      <section className="relative isolate h-[58svh] overflow-hidden bg-ultra text-card lg:h-full">
        <span aria-hidden className="absolute left-1/2 top-[10%] -z-10 aspect-[0.74] h-[80%] -translate-x-1/2 rounded-full bg-gold" />
        <div
          role="group"
          aria-label={`${user?.name ?? 'You'}, in 3D. Drag, or use the left and right arrow keys, to turn.`}
          tabIndex={0}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKey}
          className="absolute inset-0 cursor-grab touch-pan-y -outline-offset-4 active:cursor-grabbing"
        >
          {canRender3D() ? (
            <ModelBoundary fallback={<Standing avatar={draft} className="mx-auto h-full py-10" />}>
              <Suspense fallback={<CovenLoader mood="studio" tone="blue" />}>
                <Mirror avatar={draft} cue={cue} turn={turn} shadow="#0c1166" />
              </Suspense>
            </ModelBoundary>
          ) : (
            <Standing avatar={draft} className="mx-auto h-full py-10" />
          )}
        </div>
        <h1 className="title title-l pointer-events-none absolute left-[clamp(1.1rem,3.6vw,3rem)] top-7 max-w-[8ch] ">Who are you tonight?</h1>
        <div className="pointer-events-none absolute inset-x-4 bottom-5 flex justify-center gap-2 [&>*]:pointer-events-auto">
          {[
            { label: 'Surprise me', act: () => wear({ ...randomAvatar(), pose: draft.pose, idle: draft.idle, emote: draft.emote }) },
            { label: EMOTES[draft.emote]!, act: () => play(draft.emote) },
            {
              label: 'Undo',
              off: past.length === 0,
              act: () => {
                setDraft(past.at(-1)!)
                setPast(past.slice(0, -1))
                setState('idle')
              },
            },
          ].map(({ label, act, off }, i) => (
            <button key={i} type="button" disabled={off} onClick={act} className="btn btn-small border-card bg-card text-press hover:bg-press hover:text-card disabled:opacity-40">{label}</button>
          ))}
        </div>
      </section>

      <section aria-label="Wardrobe" className="flex min-h-0 flex-col border-chalk lg:border-l-[1.5px]">
        <div role="tablist" aria-label="Shelves" className="scrollbar-none flex shrink-0 overflow-x-auto border-b-[1.5px] border-chalk px-3">
          {SHELVES.map((entry) => (
            <button key={entry.id} type="button" role="tab" id={`tab-${entry.id}`} aria-selected={entry.id === shelf} aria-controls="shelf" onClick={() => setShelf(entry.id)} className={cn('relative min-h-14 shrink-0 px-3 font-semibold -outline-offset-4', entry.id === shelf ? 'after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:bg-ultra' : 'text-mist hover:text-chalk')}>
              {entry.label}
            </button>
          ))}
        </div>
        <div id="shelf" role="tabpanel" aria-labelledby={`tab-${shelf}`} data-lenis-prevent className="flex min-h-0 flex-1 flex-col gap-9 px-5 py-7 md:px-8 lg:overflow-y-auto">
          {!canRender3D() && <p className="rounded-[0.9rem] border-[1.5px] border-chalk px-5 py-4">This browser can’t draw in 3D, so you’re seeing a simple version of yourself. Everything you pick is still saved, and friends whose browsers can will see all of it.</p>}
          {current.rails.map((rail) => <RailView key={rail.field} rail={rail} avatar={draft} onPick={pick} />)}
        </div>
        <div className="sticky bottom-0 z-10 flex shrink-0 items-center gap-4 border-t-[1.5px] border-chalk bg-void px-5 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4 min-[900px]:pb-4 md:px-8">
          <p role="status" className="min-w-0 flex-1 text-mist">{note ?? (changed ? 'Not saved yet' : 'This is how everyone sees you')}</p>
          <button type="button" disabled={!changed || state === 'saving'} onClick={() => void save()} className="btn btn-blue min-h-13 px-8">
            {state === 'saving' && <MobiusMark />} {state === 'saving' ? 'Saving' : 'Wear this'}
          </button>
        </div>
      </section>
    </div>
  )
}
