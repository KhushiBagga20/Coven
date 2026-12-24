import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import { GAMES, gameById, type Game, type GameId } from '@/components/coven/games'
import { CardText } from '@/features/club/SpaceTile'
import { CourtCard } from '@/features/deck/CourtCard'
import { cn, type CSSVars } from '@/lib/utils'

/**
 * The shelf, inside a space.
 *
 * It knows how many of you there are, so it starts with what you can play
 * right now and puts the rest underneath with what they need.
 */
export type { GameId }

export function GamePicker({ live, liveLabel, liveBy, members, onPick }: {
  live: string | null
  liveLabel: string | null
  liveBy: string | null
  members: { id: string; name: string }[]
  onPick: (id: GameId) => void
}) {
  const people = members.length
  const now = GAMES.filter((game) => game.lo <= people && game.hi >= people)
  const later = GAMES.filter((game) => !now.includes(game))
  const [held, setHeld] = useState<GameId | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const on = gameById(live)

  /* Run a finger along the cards, slowing down, and open the one it stops at. */
  const choose = () => {
    let at = 0
    let last: GameId | null = null
    for (let k = 0; k < 12; k += 1) {
      const options = now.length > 1 ? now.filter((game) => game.id !== last) : now
      const next = options[Math.floor(Math.random() * options.length)]!.id
      last = next
      timers.current.push(window.setTimeout(() => setHeld(next), at))
      at += 70 + k * k * 3
    }
    timers.current.push(window.setTimeout(() => { setHeld(null); onPick(last!) }, at + 450))
  }

  return (
    <div className="sheet pb-16 pt-8 lg:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h2 className="title title-l">What are we <span className="marked [--mark:var(--color-spades)]">playing?</span></h2>
          <p className="mt-3 text-[1.1rem] text-mist">{people === 1 ? 'You can play these on your own.' : `These work with the ${people} of you.`}</p>
        </div>
        <button type="button" onClick={choose} disabled={held !== null} className="btn">Choose for us</button>
      </header>

      {on && liveLabel && (
        <button type="button" onClick={() => onPick(on.id)} className="dots mt-7 flex w-full items-center gap-5 rounded-[1.25rem] bg-spades p-3 pr-6 text-left text-press">
          <span className="w-14 shrink-0"><CourtCard court={on.court} /></span>
          <span className="min-w-0 flex-1"><span className="title title-s block">{liveLabel} is on</span><span className="block">{liveBy ? `${liveBy} started it.` : 'Somebody here started it.'}</span></span>
          <span className="flex items-center gap-2 font-semibold">Join <ArrowRight aria-hidden className="size-5" /></span>
        </button>
      )}

      <ul className="dealt mt-8 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {now.map((game, i) => (
          <li key={game.id} className="arrive" style={{ '--i': i } as CSSVars}>
            <button type="button" disabled={held !== null} onClick={() => onPick(game.id)} className={cn('group block w-full rounded-xl text-left outline-offset-8 transition-[transform,opacity] duration-200', held === game.id && '-translate-y-4', held && held !== game.id && 'opacity-40')}>
              <span className="lift"><CourtCard court={game.court} /></span>
              <CardText title={game.title}><span className="max-sm:hidden">{game.line}</span></CardText>
            </button>
          </li>
        ))}
      </ul>

      {later.length > 0 && (
        <section aria-labelledby="later" className="mt-14 border-t border-line pt-7">
          <h3 id="later" className="title title-m">{later.every((game) => game.lo > people) ? 'When more of you are here' : 'Not with this many'}</h3>
          <ul className="mt-5 flex flex-wrap gap-x-10 gap-y-5">
            {later.map((game) => <li key={game.id} className="flex items-center gap-4"><span className="w-12 shrink-0 opacity-60"><CourtCard court={game.court} /></span><span><span className="block font-semibold">{game.title}</span><span className="block text-mist">{needs(game, people)}</span></span></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}

const needs = (game: Game, people: number) => (people < game.lo ? `Needs ${game.lo - people === 1 ? 'one more person' : `${game.lo - people} more people`}` : `Takes ${game.hi} at most`)
