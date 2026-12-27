import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'

import { CovenLoader } from '@/components/mobius/Mobius'
import type { TimerPhase, useStudyTimer } from '@/features/study/useStudyTimer'
import { cn } from '@/lib/utils'

/**
 * The room's clock. One countdown, the same on every screen.
 *
 * The server only speaks when something changes (start, pause, skip). Each
 * screen works out the seconds for itself.
 */

type Timer = ReturnType<typeof useStudyTimer>
const PHASE: Record<TimerPhase, string> = { focus: 'Focus', short: 'A short break', long: 'A long break' }
const LENGTHS: { label: string; durations: Partial<Record<TimerPhase, number>> }[] = [
  { label: '25 on, 5 off', durations: { focus: 25 * 60, short: 5 * 60 } },
  { label: '50 on, 10 off', durations: { focus: 50 * 60, short: 10 * 60 } },
  { label: '90 on, 20 off', durations: { focus: 90 * 60, short: 20 * 60 } },
]

function clock(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds))
  const minutes = Math.floor(whole / 60)
  return `${String(minutes).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`
}

/** Re-renders once a second while the count is running. */
function useTick(running: boolean) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => tick((n) => n + 1), 1000)
    return () => window.clearInterval(id)
  }, [running])
}

/** The clock, small, above whatever you're studying. */
export function TimerChip({ timer, open, onOpen, wide }: { timer: Timer; open: boolean; onOpen: () => void; /** As the clock in the side list, with its name. */ wide?: boolean }) {
  const { snapshot, remaining, send, connected } = timer
  useTick(!!snapshot?.running)
  if (!snapshot) return null
  if (wide) {
    return (
      <div className={cn('flex items-center gap-2 rounded-[0.9rem] p-1.5 pl-0', snapshot.running && snapshot.phase === 'focus' ? 'bg-diamonds text-bone' : open ? 'bg-chalk text-void' : 'bg-deep', !connected && 'opacity-50')}>
        <button type="button" onClick={onOpen} aria-pressed={open} title={connected ? 'The room’s timer' : 'Reconnecting'} className="min-w-0 flex-1 rounded-[0.7rem] py-1 pl-4 text-left"><span className="block text-[0.95rem] opacity-75">{PHASE[snapshot.phase]}</span><span className="title block text-[1.7rem] tabular-nums leading-none">{clock(remaining())}</span></button>
        <button type="button" onClick={() => send({ action: snapshot.running ? 'pause' : 'start' })} aria-label={snapshot.running ? 'Pause the timer' : 'Start the timer'} className={cn('grid size-12 shrink-0 place-items-center rounded-[0.7rem] transition-colors', snapshot.running ? 'bg-press/25 hover:bg-press/40' : 'bg-elevated text-chalk hover:bg-line')}>{snapshot.running ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 translate-x-px fill-current" />}</button>
      </div>
    )
  }
  return (
    <span className={cn('flex items-center rounded-full border border-line', snapshot.running && snapshot.phase === 'focus' && 'border-diamonds bg-diamonds text-bone', !connected && 'opacity-50')}>
      <button type="button" onClick={onOpen} aria-pressed={open} title={connected ? 'The room’s timer' : 'Reconnecting'} className="min-h-9 rounded-l-full pl-4 pr-1.5 font-semibold tabular-nums"><span className="sr-only">{PHASE[snapshot.phase]}, </span>{clock(remaining())}</button>
      <button type="button" onClick={() => send({ action: snapshot.running ? 'pause' : 'start' })} aria-label={snapshot.running ? 'Pause the timer' : 'Start the timer'} className="grid size-9 place-items-center rounded-full">{snapshot.running ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 fill-current" />}</button>
    </span>
  )
}

/** A sitting that's been started and not put away: counting, paused part of the way through, or just run out. */
export const timerIsOn = ({ snapshot, remaining }: Timer) => !!snapshot && (snapshot.running || (remaining() > 0 && remaining() < snapshot.durations[snapshot.phase]))

/** The clock at the table, for as long as there's a sitting on. */
export function TableTimer({ timer, onOpen }: { timer: Timer; onOpen: () => void }) {
  const { snapshot, remaining, send, connected } = timer
  useTick(!!snapshot?.running)
  if (!snapshot) return null
  const left = remaining()
  const over = left <= 0
  const focus = snapshot.phase === 'focus'
  return (
    <span className={cn('flex max-w-full items-center rounded-[0.75rem]', focus && (snapshot.running || over) ? 'bg-diamonds text-bone' : 'bg-elevated text-chalk', !connected && 'opacity-50')}>
      <button type="button" onClick={onOpen} title={connected ? 'Open Study' : 'Reconnecting'} className={cn('min-h-[2.85rem] rounded-[0.75rem] pl-4 font-semibold', over ? 'pr-4' : 'pr-1.5')}>
        {over ? (focus ? 'Time for a break' : 'Break’s over') : <>{PHASE[snapshot.phase]}{!snapshot.running && ', paused'} <span className="title ml-1.5 text-[1.3rem] tabular-nums">{clock(left)}</span></>}
      </button>
      {!over && <button type="button" onClick={() => send({ action: snapshot.running ? 'pause' : 'start' })} aria-label={snapshot.running ? 'Pause the timer for everyone' : 'Carry on with the timer'} title={snapshot.running ? 'Pause for everyone' : 'Carry on'} className="grid size-11 shrink-0 place-items-center rounded-[0.75rem]">{snapshot.running ? <Pause aria-hidden className="size-4.5 fill-current" /> : <Play aria-hidden className="size-4.5 fill-current" />}</button>}
    </span>
  )
}

export function FocusTimer({ timer }: { timer: Timer }) {
  const { snapshot, remaining, send } = timer
  useTick(!!snapshot?.running)
  if (!snapshot) return <CovenLoader line="Finding the clock" className="h-full" />

  const left = remaining()
  const total = snapshot.durations[snapshot.phase]
  const finished = left <= 0
  return (
    <div data-lenis-prevent className="flex h-full flex-col justify-center overflow-y-auto pb-10">
      <p className="text-[1.3rem] font-medium">{finished ? `${PHASE[snapshot.phase]}, done. Next: ${PHASE[snapshot.next].toLowerCase()}.` : PHASE[snapshot.phase]}</p>
      {/* Not a live region: reading every second aloud would be unusable. */}
      <p className="title tabular-nums text-[clamp(6rem,27vw,22rem)] leading-[0.86]" aria-live="off">{clock(left)}</p>
      <div aria-hidden className="mt-7 h-2 max-w-4xl bg-line"><div className={cn('h-full origin-left transition-transform duration-1000 ease-linear', snapshot.phase === 'focus' ? 'bg-diamonds' : 'bg-candle')} style={{ transform: `scaleX(${total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0})` }} /></div>
      <div className="mt-7 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={() => send({ action: snapshot.running ? 'pause' : 'start' })} className="btn btn-main min-h-14 px-8 text-[1.1rem]">{snapshot.running ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 fill-current" />}{snapshot.running ? 'Pause' : 'Start for everyone'}</button>
        <button type="button" onClick={() => send({ action: 'skip' })} className="btn min-h-14"><SkipForward aria-hidden className="size-5" /> {snapshot.next === 'focus' ? 'Back to it' : 'Take the break'}</button>
        <button type="button" onClick={() => send({ action: 'reset' })} className="btn btn-quiet min-h-14"><RotateCcw aria-hidden className="size-5" /> Reset</button>
      </div>
      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="How long">
        {LENGTHS.map((length) => <button key={length.label} type="button" onClick={() => send({ action: 'configure', durations: length.durations })} aria-pressed={snapshot.durations.focus === length.durations.focus} className="choice">{length.label}</button>)}
      </div>
      <p className="mt-6 text-mist">{[snapshot.completed > 0 && `${snapshot.completed} ${snapshot.completed === 1 ? 'sitting' : 'sittings'} done so far`, snapshot.by && `${snapshot.by.name} ${verb(snapshot.by.action)}`].filter(Boolean).join('. ')}</p>
    </div>
  )
}

function verb(action: string) {
  switch (action) {
    case 'start':
      return 'started it'
    case 'pause':
      return 'paused it'
    case 'reset':
      return 'reset it'
    case 'skip':
      return 'skipped ahead'
    case 'configure':
      return 'changed the length'
    default:
      return 'opened it'
  }
}
