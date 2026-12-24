import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Users } from 'lucide-react'

import { GAMES, gameById, type Game, type GameId } from '@/components/coven/games'
import { CourtCard } from '@/features/deck/CourtCard'
import { SUIT_ORDER } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import { rankOf } from '@/features/deck/Card'
import { ripple } from '@/features/play/Board'
import { OnNow } from '@/features/play/OnNow'
import { StageTitle } from '@/features/play/StageTitle'
import { Tilt } from '@/features/play/Tilt'
import { calm } from '@/lib/motion'
import { cn, type CSSVars } from '@/lib/utils'
import { Scene } from './scenes'
import './wall.css'

/** Left to right, top to bottom, so no two neighbours are the same colour. */
const ORDER: GameId[] = ['mafia', 'trivia', 'draw', 'truthdare', 'songquiz', 'geo', 'wordle', 'knowme', 'penfight', 'fightkaro']
const WALL = ORDER.map((id) => GAMES.find((game) => game.id === id)!)
const FIELD = { hearts: 'red', spades: 'black', diamonds: 'bone', clubs: 'bone' } as const

/**
 * Every game at once, each one playing itself.
 *
 * You shouldn't have to know a game's name to know what it is, so a tile shows
 * you: point at it and the pieces act it out. When nobody is pointing they take
 * turns, which is also how a phone gets to see them. One press opens a game.
 */
export function GameWall({ people, live, onPick, children }: {
  /** How many are in the space, when there is one. Games that need more say so. */
  people?: number
  live?: { id: GameId; label: string; by: string | null } | null
  onPick: (id: GameId) => void
  children?: ReactNode
}) {
  const [over, setOver] = useState<GameId | null>(null)
  const [turn, setTurn] = useState<GameId | null>(null)
  const [flicked, setFlicked] = useState<GameId | null>(null)
  const [landed, setLanded] = useState(false)
  const wall = useRef<HTMLUListElement>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])

  /* With nobody pointing, one tile at a time takes a turn: one you can see, and not the same one twice. */
  const idle = !over && !flicked
  useEffect(() => {
    if (!idle || calm()) return
    const next = () => {
      if (document.hidden) return
      const seen = [...(wall.current?.children ?? [])].filter((tile) => {
        const box = tile.getBoundingClientRect()
        return box.top > -box.height * 0.3 && box.bottom < window.innerHeight + box.height * 0.1
      }).map((tile) => (tile as HTMLElement).dataset.game as GameId)
      setTurn((last) => { const rest = seen.filter((id) => id !== last); return rest[Math.floor(Math.random() * rest.length)] ?? null })
    }
    const first = window.setTimeout(next, 900)
    const beat = window.setInterval(next, 3600)
    return () => { window.clearTimeout(first); window.clearInterval(beat); setTurn(null) }
  }, [idle])

  const fits = (game: Game) => people === undefined || (game.lo <= people && game.hi >= people)
  const pool = WALL.filter(fits)

  /* Flick across the wall, slowing down, and open the one it stops on. */
  const choose = () => {
    if (flicked || !pool.length) return
    setLanded(false)
    let wait = 0
    let last: Game | null = null
    for (let step = 0; step < (calm() ? 1 : 14); step += 1) {
      const rest = pool.length > 1 ? pool.filter((game) => game !== last) : pool
      const next = rest[Math.floor(Math.random() * rest.length)]!
      last = next
      timers.current.push(window.setTimeout(() => setFlicked(next.id), wait))
      wait += 70 + step * step * 2.6
    }
    const winner = last!
    timers.current.push(window.setTimeout(() => {
      setLanded(true)
      const tile = wall.current?.querySelector<HTMLElement>(`[data-game="${winner.id}"]`)
      tile?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })
      const box = tile?.getBoundingClientRect()
      if (box) ripple(box.left + box.width / 2, box.top + box.height / 2, 7)
    }, wait - 260))
    timers.current.push(window.setTimeout(() => { setFlicked(null); setLanded(false); onPick(winner.id) }, wait + 1000))
  }

  const awake = flicked ?? over ?? turn
  const on = gameById(live?.id)

  return (
    <div className="mx-auto w-full max-w-[100rem] px-[clamp(1rem,3vw,2.5rem)] pb-8 pt-[clamp(1.4rem,3.4svh,2.6rem)]">
      <StageTitle text="What are we playing?" most={5.6}>
        <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <span>{children}</span>
          {!live && pool.length > 1 && <button type="button" onClick={choose} disabled={!!flicked} className="btn btn-main">Choose for us</button>}
        </span>
      </StageTitle>

      {live && on && <div className="mt-6"><OnNow card={<span className="block w-14"><CourtCard court={on.court} /></span>} line={`${live.by ?? 'Somebody here'} started it`} title={`${live.label} is on`} action="Join in" onClick={() => onPick(on.id)} /></div>}

      <div className="@container/wall mt-6">
        <ul ref={wall} className="wall">
          {WALL.map((game, i) => {
            const short = people !== undefined && people < game.lo
            return (
              <li key={game.id} data-game={game.id} className={cn('arrive', awake === game.id && 'z-10')} style={{ '--i': i * 1.2 } as CSSVars}>
                <Tilt most={5} className="h-full">
                  <button
                    type="button"
                    disabled={!!flicked}
                    onClick={() => onPick(game.id)}
                    onPointerEnter={(event) => event.pointerType === 'mouse' && setOver(game.id)}
                    onPointerLeave={() => setOver((now) => (now === game.id ? null : now))}
                    onFocus={() => setOver(game.id)}
                    onBlur={() => setOver((now) => (now === game.id ? null : now))}
                    className="block size-full rounded-[1rem] text-left outline-offset-4"
                  >
                    <Tile game={game} awake={awake === game.id} picked={flicked === game.id} on={live?.id === game.id} short={short} people={people ?? 0} />
                    {landed && flicked === game.id && <Throw />}
                  </button>
                </Tilt>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function Tile({ game, awake, picked, on, short, people }: { game: Game; awake: boolean; picked: boolean; on: boolean; short: boolean; people: number }) {
  const big = game.id === 'mafia'
  const wide = big || game.id === 'fightkaro'
  const suit = game.court.suit
  const notch = <span aria-hidden className="notch">{rankOf(game.title)}<Pip suit={suit} /></span>
  const more = game.lo - people
  return (
    <span data-suit={suit} data-field={FIELD[suit]} className={cn('picture-card game-tile', awake && 'awake', picked && 'picked')}>
      <span className="art">
        <span className={cn('act', short && 'opacity-55')}><Scene game={game.id} tall={big} className="scene size-full" /></span>
        {/* In Mafia the floor the pieces stand on runs down behind the words. */}
        <span className={cn('relative px-3.5 pb-3 pr-9', big ? 'bg-[#8f0f1d] pt-3' : 'pt-0.5')}>
          <span className={cn('title block', big ? 'text-[2.6rem]' : 'text-[1.25rem] @min-[40rem]/wall:text-[1.55rem]')}>{game.title}</span>
          <span className={cn('mt-1 block text-[0.95rem] leading-snug', !wide && 'max-sm:sr-only')}>{game.how}</span>
        </span>
        <span className="absolute right-3 top-2 flex items-center gap-1.5 text-[0.92rem] font-medium">
          {on ? <><span aria-hidden className="lit" />On now</> : short ? `Needs ${more} more` : <><Users aria-hidden className="size-4" /><span aria-hidden>{game.hi > 50 ? `${game.lo}+` : `${game.lo}–${game.hi}`}</span><span className="sr-only">{game.label}</span></>}
        </span>
      </span>
      {notch}{notch}
    </span>
  )
}

/** Suits, thrown in the air. */
function Throw() {
  return (
    <span aria-hidden className="pips pointer-events-none absolute inset-0 z-20">
      {Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2
        const far = 105 + (i % 3) * 34
        return <span key={i} className={i % 2 ? 'text-hearts' : 'text-bone'} style={{ '--x': `${Math.cos(angle) * far * 1.4}px`, '--y': `${Math.sin(angle) * far - 30}px`, '--r': `${i * 47 - 300}deg` } as CSSVars}><Pip suit={SUIT_ORDER[i % 4]!} /></span>
      })}
    </span>
  )
}
