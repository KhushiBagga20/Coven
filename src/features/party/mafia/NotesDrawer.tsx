import { useState } from 'react'
import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'

import type { Character } from '@/lib/characters'
import { cn } from '@/lib/utils'
import { Emblem } from './art'
import { ROLE_GUIDE } from './guide'
import { firstName } from './helpers'
import { HUNCH_LABEL, type Hunch } from './notes'
import { Portrait } from './Seat'
import { HowToPlay, RoleFacts } from './Story'
import { isFamily, type MafiaView, type SeatView } from './types'

type Page = 'you' | 'votes' | 'rules'

/**
 * Everything worth looking up during a game, behind one button: your own card
 * and what you make of everybody, who voted for whom, and the rules.
 */
export function Notes({ view, character, notes, onNote }: {
  view: MafiaView
  character: (id: string) => Character | undefined
  notes: Record<string, Hunch>
  onNote: (id: string) => void
}) {
  const me = view.me
  const pages: [Page, string][] = [...(me ? [['you', 'Your card'] as [Page, string]] : []), ['votes', 'Votes'], ['rules', 'Rules']]
  const [open, setOpen] = useState<Page>('you')
  const page = pages.some(([id]) => id === open) ? open : pages[0]![0]
  return (
    <Dialog.Root>
      <Dialog.Trigger className="btn btn-small">Notes</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="arrive fixed inset-0 z-[200] bg-press/75" />
        <Dialog.Content aria-describedby={undefined} className="arrive fixed inset-x-0 bottom-0 z-[201] flex h-[84svh] flex-col rounded-t-[1.4rem] bg-deep shadow-[0_0_0_1px_var(--color-line)] outline-none sm:inset-y-4 sm:left-auto sm:right-4 sm:h-auto sm:w-[27rem] sm:rounded-[1.4rem]">
          <Dialog.Title className="sr-only">Notes</Dialog.Title>
          <div className="flex shrink-0 items-center gap-1.5 p-4">
            {pages.map(([id, label]) => <button key={id} type="button" aria-pressed={id === page} onClick={() => setOpen(id)} className="choice">{label}</button>)}
            <Dialog.Close aria-label="Close" className="btn btn-icon btn-quiet ml-auto"><X aria-hidden className="size-5" /></Dialog.Close>
          </div>
          <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-2 sm:px-6">
            {page === 'you' && me && <YourCard view={view} me={me} character={character} notes={notes} onNote={onNote} />}
            {page === 'votes' && <PastVotes view={view} character={character} />}
            {page === 'rules' && <HowToPlay view={view} />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ── your card ────────────────────────────────────────────────────────── */

/** Who you are at the top of a page or a panel. */
export function RoleHead({ me }: { me: NonNullable<MafiaView['me']> }) {
  return (
    <div className="flex items-center gap-4">
      <span className="grid size-14 shrink-0 place-items-center rounded-[0.8rem] bg-bone"><Emblem role={me.role} className={cn('size-9', isFamily(me.role) ? 'text-hearts' : 'text-press')} /></span>
      <h3 className="title title-m">{ROLE_GUIDE[me.role].you}</h3>
    </div>
  )
}

function YourCard({ view, me, character, notes, onNote }: { view: MafiaView; me: NonNullable<MafiaView['me']>; character: (id: string) => Character | undefined; notes: Record<string, Hunch>; onNote: (id: string) => void }) {
  const others = view.players.filter((p) => p.id !== me.id)
  return (
    <>
      <RoleHead me={me} />
      <RoleFacts role={me.role} className="mt-3" />
      <Known view={view} me={me} />
      <h3 className="title title-s mt-7">What you think of them</h3>
      <p className="mt-1 text-mist">Tap a name to mark it. Nobody else sees this.</p>
      <ul className="mt-3">
        {others.map((p) => {
          const note = notes[p.id]
          return (
            <li key={p.id} className="border-b border-line last:border-0">
              <button type="button" onClick={() => onNote(p.id)} aria-label={`${p.name}: ${note ? HUNCH_LABEL[note] : 'no mark'}. Change`} className={cn('flex w-full items-center gap-3 rounded-[0.6rem] py-2.5 text-left outline-none focus-visible:outline-3 focus-visible:outline-signal', !p.alive && 'opacity-50')}>
                <Portrait name={p.name} character={character(p.id)} className="size-9 rounded-[0.6rem]" />
                <span className={cn('min-w-0 flex-1 truncate font-semibold', !p.alive && 'line-through')}>{firstName(p)}</span>
                <span className={cn('rounded-[0.5rem] px-2.5 py-1 font-semibold', note === 'suspect' ? 'bg-hearts text-bone' : note === 'trust' ? 'bg-bone text-press' : 'bg-elevated text-mist')}>{note ? HUNCH_LABEL[note] : 'Mark'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** What your role has told you so far, that nobody else at the table knows. */
export function Known({ view, me }: { view: MafiaView; me: NonNullable<MafiaView['me']> }) {
  const seat = (id: string | null): SeatView | undefined => view.players.find((p) => p.id === id)
  if (isFamily(me.role)) {
    const family = view.players.filter((p) => isFamily(p.role) && p.id !== me.id)
    return <p className="mt-3 leading-snug">{family.length ? <>With you in the Family: <b className="font-semibold">{family.map((p) => `${firstName(p)}${p.alive ? '' : ' (out)'}`).join(', ')}</b>.</> : 'You’re working alone.'}</p>
  }
  if (me.role === 'doctor') return <p className="mt-3 leading-snug">{me.lastProtected ? `You protected ${me.lastProtected === me.id ? 'yourself' : firstName(seat(me.lastProtected))} last, so not them tonight. ` : ''}{me.selfSaveUsed ? 'You’ve already protected yourself once.' : 'You can protect yourself once.'}</p>
  if (me.role === 'detective' && me.files.length) {
    return (
      <>
        <ul className="mt-3">
          {me.files.map((f) => <li key={f.round} className="flex items-baseline justify-between gap-3 border-b border-line py-2.5"><span className="font-semibold">{firstName(seat(f.target))}</span><span className={f.family ? 'font-semibold text-signal-bright' : 'text-mist'}>{f.family ? 'In the Family' : 'Looks innocent'}</span></li>)}
        </ul>
        {view.options.godfather && view.players.length >= 7 && <p className="mt-2 text-mist">The Godfather looks innocent too.</p>}
      </>
    )
  }
  return null
}

/* ── the record ───────────────────────────────────────────────────────── */

function PastVotes({ view, character }: { view: MafiaView; character: (id: string) => Character | undefined }) {
  const seat = (id: string | null) => view.players.find((p) => p.id === id)
  const name = (id: string | null) => firstName(seat(id))
  if (!view.ledger.length) return <p className="max-w-[36ch] leading-snug text-mist">Nobody has voted yet. Every vote is kept here, so you can hold people to it.</p>
  return (
    <ol className="space-y-9">
      {[...view.ledger].reverse().map((day) => {
        const accused = seat(day.accused)
        const guilty = Object.entries(day.judgement).filter(([, g]) => g).map(([id]) => name(id))
        const innocent = Object.entries(day.judgement).filter(([, g]) => !g).map(([id]) => name(id))
        return (
          <li key={day.round}>
            <h3 className="title title-m">Day {day.round}</h3>
            <p className="mt-1 text-mist">{day.outcome === 'hanged' ? `${name(day.accused)} was voted out.` : day.outcome === 'acquitted' ? `${name(day.accused)} went on trial and walked free.` : 'Nobody went on trial.'}</p>
            <ul className="mt-2">
              {Object.entries(day.nominations).map(([voter, target]) => (
                <li key={voter} className="flex items-center gap-3 border-b border-line py-2">
                  <Portrait name={seat(voter)?.name ?? ''} character={character(voter)} className="size-8 rounded-[0.55rem]" />
                  <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{name(voter)}</b> <span className="text-mist">{target ? 'named' : 'named no one'}</span> {target && <b className="font-semibold">{name(target)}</b>}</span>
                </li>
              ))}
            </ul>
            {accused && <p className="mt-3 leading-snug"><span className="font-semibold text-signal-bright">Guilty</span> {guilty.join(', ') || 'nobody'}<br /><span className="font-semibold">Innocent</span> {innocent.join(', ') || 'nobody'}</p>}
          </li>
        )
      })}
    </ol>
  )
}
