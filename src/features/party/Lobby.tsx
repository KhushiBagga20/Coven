import type { ReactNode } from 'react'

import { gameById, type GameId } from '@/components/coven/games'
import { Spinner } from '@/components/mobius/Spinner'
import { CourtCard } from '@/features/deck/CourtCard'
import { SUITS } from '@/features/deck/inks'
import { Disc } from '@/features/play/Disc'
import { FaceOf } from '@/features/deck/Face'
import { BackToGames } from '@/features/party/chrome'

/**
 * Before a game: its picture, who is playing, and what they get to choose.
 *
 * Every game is set up on this one page, so learning one teaches you the rest.
 * The options are the only part a game brings of its own.
 */
export function Lobby({ game, title, lead, players, selfId, children, error, ready, busy = false, label, note, onStart }: {
  game: GameId
  title?: string
  lead: ReactNode
  players: { id: string; name: string; you?: boolean }[]
  selfId?: string
  children?: ReactNode
  error?: string | null
  ready: boolean
  busy?: boolean
  /** What the start button says. When it can't start, this says why. */
  label: string
  note?: ReactNode
  onStart: () => void
}) {
  return (
    <div className="sheet grid gap-x-14 gap-y-8 py-6 items-start lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:py-10">
      <div className="relative isolate mx-auto w-[min(84%,calc((100svh-var(--bar)-10rem)*5/7))] py-8 max-lg:hidden lg:sticky lg:top-6"><Disc ink={SUITS[gameById(game)!.court.suit].ink} className="absolute left-1/2 top-1/2 -z-10 w-[128%] -translate-x-1/2 -translate-y-1/2" /><span className="lift -rotate-2"><CourtCard court={gameById(game)!.court} /></span></div>
      <div className="flex flex-col">
        <BackToGames label className="btn btn-small btn-quiet -ml-4 mb-3 self-start" />
        <h2 className="title title-l">{title ?? gameById(game)?.title}</h2>
        <p className="mt-4 max-w-[52ch] text-[1.1rem] text-mist">{lead}</p>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-3" aria-label="At the table">
          {players.map((player) => (
            <li key={player.id} className="flex items-center gap-2.5 font-semibold"><FaceOf id={player.id} className="size-10" />{player.you || player.id === selfId ? 'You' : player.name}</li>
          ))}
        </ul>
        {children && <fieldset disabled={busy} aria-busy={busy} className="rule mt-8 min-w-0 disabled:opacity-60">{children}</fieldset>}
        {error && <p role="alert" className="mt-5 font-medium text-signal-bright">{error}</p>}
        <div className="sticky bottom-0 -mx-1 mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 bg-void px-1 pb-4 pt-6">
          <button type="button" disabled={!ready || busy} onClick={onStart} className="btn btn-main min-h-13 px-8 text-[1.05rem] max-sm:w-full">{busy && <Spinner aria-hidden className="size-5" />}{label}</button>
          {note && <p className="max-w-[40ch] text-mist">{note}</p>}
        </div>
      </div>
    </div>
  )
}

/** One choice in a lobby: what it is on the left, what you can pick on the right. */
export function Option({ label, hint, children, stack = false }: { label: string; hint?: ReactNode; children: ReactNode; stack?: boolean }) {
  return (
    <div className={stack ? 'border-b border-line py-5' : 'flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line py-4'}>
      <div className={stack ? 'mb-3.5' : 'min-w-40'}>
        <p className="font-semibold">{label}</p>
        {hint && <p className="max-w-[48ch] text-mist">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** Yes or no, as a box you tick. */
export function Tick({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-5 border-b border-line py-4">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="block max-w-[48ch] text-mist">{hint}</span>}</span>
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 size-6 shrink-0 accent-clubs" />
    </label>
  )
}

/** Choices with a sentence each, where the sentence is what you choose by. */
export function Picks<T extends string>({ label, items, chosen, onPick, off }: { label: string; items: readonly { id: T; label: string; hint?: string }[]; chosen: (id: T) => boolean; onPick: (id: T) => void; off?: (id: T) => boolean }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={chosen(item.id)} disabled={off?.(item.id)} onClick={() => onPick(item.id)} className="rounded-[1rem] bg-deep px-4 py-3 text-left transition-colors enabled:hover:bg-elevated disabled:opacity-40 aria-pressed:bg-chalk aria-pressed:text-void">
          <span className="block font-semibold">{item.label}</span>
          {item.hint && <span className="block opacity-80">{item.hint}</span>}
        </button>
      ))}
    </div>
  )
}
