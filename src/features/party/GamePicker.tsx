import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Dices } from 'lucide-react'

import { GAMES, type Game, type GameId } from '@/components/coven/games'
import { Portrait } from '@/features/avatar/Portrait'
import { PosterWall } from '@/features/club/PosterWall'
import type { Character } from '@/lib/characters'
import { cn } from '@/lib/utils'

/**
 * "What are we playing?", asked inside a space.
 *
 * The same posters as the games cupboard, plus what only the room can know: who
 * is here, which games that many can play, and whether one is already going.
 */
export type { GameId }

const RANGES: Record<string, [number, number]> = { any: [0, 99], '1': [1, 1], '2': [2, 2], '3-5': [3, 5], '6+': [6, 99] }
const CHIPS: [string, string][] = [
  ['any', 'Any number'],
  ['1', 'Just me'],
  ['2', 'Two'],
  ['3-5', '3 to 5'],
  ['6+', '6 or more'],
]
const fits = (g: Game, [lo, hi]: [number, number]) => g.lo <= hi && g.hi >= lo

export function GamePicker({
  live,
  liveLabel,
  liveBy,
  members,
  onPick,
}: {
  live: string | null
  liveLabel: string | null
  liveBy: string | null
  members: { id: string; name: string; you?: boolean; character?: Character }[]
  onPick: (id: GameId) => void
}) {
  const [filter, setFilter] = useState('any')
  const [selected, setSelected] = useState<GameId | null>(null)
  const [shuffling, setShuffling] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const range = RANGES[filter] ?? RANGES.any!
  const people = members.length
  const chosen = GAMES.find((g) => g.id === selected) ?? null
  const liveGame = GAMES.find((g) => g.id === live)

  const reason = (g: Game) => (fits(g, range) ? null : range[1] < g.lo ? (range[1] === 1 ? 'Needs a friend' : `Needs ${g.lo} or more`) : `${g.hi} at most`)

  /* Flick through the games that fit, slowing down, and land on one. */
  const surprise = () => {
    if (shuffling) return
    const pool = GAMES.filter((g) => fits(g, range)).map((g) => g.id)
    if (!pool.length) return
    setShuffling(true)
    let at = 0
    let previous: GameId | null = null
    for (let k = 0; k < 14; k += 1) {
      const options: GameId[] = pool.length > 1 ? pool.filter((id) => id !== previous) : pool
      const next = options[Math.floor(Math.random() * options.length)]!
      previous = next
      timers.current.push(window.setTimeout(() => setSelected(next), at))
      at += 70 + k * k * 2.6
    }
    timers.current.push(window.setTimeout(() => setShuffling(false), at))
  }

  return (
    <div className="min-h-full bg-lagoon pb-36 text-chalk">
      <header className="flex flex-wrap items-end justify-between gap-6 px-6 pb-7 pt-8 sm:pl-20 md:pr-10 md:pt-12">
        <div>
          <h1 className="font-poster text-[clamp(2.6rem,7vw,6rem)] text-butter">What are we playing?</h1>
          <div className="mt-4 flex items-center gap-3" style={{ ['--here-ring' as string]: 'var(--color-lagoon)' }}>
            <span className="flex">{members.slice(0, 6).map((m, i) => m.character && <Portrait key={m.id} avatar={m.character.avatar} name={m.you ? `${m.name} (you)` : m.name} className={cn('size-11', i > 0 && '-ml-2.5')} />)}</span>
            <p className="text-[1rem] text-powder">{people <= 1 ? 'Just you so far. Some of these work alone; the rest can wait for friends.' : `${people} of you at the table.`}</p>
          </div>
        </div>
        <button type="button" onClick={surprise} disabled={shuffling} className="piece piece-butter flex min-h-13 items-center gap-2.5 rounded-[1.3rem] px-6 text-[1.05rem] font-semibold">
          <Dices aria-hidden className={cn('size-6', shuffling && 'animate-spin')} /> Surprise us
        </button>
      </header>

      <div role="group" aria-label="How many are playing" className="scrollbar-none flex gap-2 overflow-x-auto px-6 pb-6 sm:pl-20">
        {CHIPS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => {
              setFilter(id)
              if (chosen && !fits(chosen, RANGES[id] ?? RANGES.any!)) setSelected(null)
            }}
            className={cn('min-h-11 shrink-0 rounded-full px-5 font-semibold transition-colors', filter === id ? 'bg-chalk text-ink' : 'bg-lagoon-deep hover:bg-teal-deep')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="px-3 sm:pl-16 sm:pr-4 md:pr-7">
        {liveGame && liveLabel && (
          <button type="button" onClick={() => onPick(liveGame.id)} className="piece piece-mint mb-4 flex w-full flex-wrap items-center gap-x-3 rounded-[1.6rem] px-6 py-4 text-left text-[1.08rem]">
            <strong className="font-semibold">{liveLabel} is on right now.</strong>
            <span className="flex-1">{liveBy ? `${liveBy} started it.` : 'Somebody here started it.'}</span>
            <span className="flex items-center gap-2 font-semibold">Jump in <ArrowRight aria-hidden className="size-5" /></span>
          </button>
        )}
        <PosterWall
          chosen={selected}
          off={reason}
          onPick={(id) => {
            const game = GAMES.find((g) => g.id === id)!
            if (!shuffling && !reason(game)) setSelected((current) => (current === id ? null : id))
          }}
          flag={(game) => (live === game.id ? <span className="rounded-full bg-mint px-3 py-1.5 text-[0.85rem] font-semibold text-ink">On now</span> : null)}
        />
      </div>

      {chosen && !shuffling && (
        <div role="region" aria-label="Your pick" className="deal pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3" style={{ ['--deal' as string]: '0deg' }}>
          <div className="day pointer-events-auto flex w-full max-w-3xl flex-wrap items-center gap-3 rounded-[1.8rem] bg-paper p-3 pl-6 shadow-[0.5rem_0.5rem_0_0_rgb(13_16_44/0.35)]">
            <p className="min-w-48 flex-1">
              <span className="font-poster block text-[1.5rem]">{chosen.title}</span>
              <span className="mt-1 block text-[0.95rem] text-ink-soft">{chosen.line}</span>
            </p>
            <button type="button" onClick={() => onPick(chosen.id)} className="piece piece-butter flex min-h-13 items-center gap-2.5 rounded-[1.3rem] px-7 text-[1.08rem] font-semibold">
              Set it up <ArrowRight aria-hidden className="size-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
