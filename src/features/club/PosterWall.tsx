import type { ReactNode } from 'react'

import { GameArt } from '@/components/coven/GameArt'
import { GAMES, type Game, type GameId } from '@/components/coven/games'
import { Grain } from '@/components/coven/Pieces'
import { cn, type CSSVars } from '@/lib/utils'

/** How the ten boxes are stacked on a wide screen. Order is the shelf's. */
const SPANS = {
  wide: 'col-span-12 lg:col-span-6 aspect-[1.25] sm:aspect-[1.7] lg:aspect-auto',
  tall: 'col-span-6 lg:col-span-3 aspect-[0.8]',
  square: 'col-span-6 lg:col-span-3 aspect-[0.8]',
} as const

export function Poster({ game, onPick, flag, off, chosen, className, i = 0 }: { game: Game; onPick: (id: GameId) => void; flag?: ReactNode; off?: string | null; chosen?: boolean; className?: string; i?: number }) {
  return (
    <button
      type="button"
      onClick={() => onPick(game.id)}
      aria-disabled={off ? true : undefined}
      aria-pressed={chosen}
      className={cn('tile tile-link deal group flex flex-col justify-between text-left', off && 'saturate-[0.35]', chosen && 'outline-4 outline-offset-4 outline-butter', className)}
      style={{ background: game.ground, color: game.type, '--i': i, '--tip': i % 2 ? '0.5deg' : '-0.5deg' } as CSSVars}
    >
      <GameArt id={game.id} wide={game.span === 'wide'} className="tile-art absolute inset-x-0 bottom-0 -z-10 h-full w-full origin-bottom" />
      <Grain className="-z-10" />
      <span className="block p-5 md:p-6">
        <span className={cn('font-poster block', game.span === 'wide' ? 'max-w-[9ch] text-[clamp(2.2rem,4.4vw,4rem)]' : 'max-w-[8ch] text-[clamp(1.5rem,2.4vw,2.3rem)]')}>{game.title}</span>
      </span>
      <span className="flex flex-wrap items-end justify-between gap-2 p-3.5">
        <span className="rounded-full bg-ink px-3.5 py-1.5 text-[0.85rem] font-semibold text-chalk">{off ?? game.label}</span>
        {flag}
      </span>
    </button>
  )
}

/** Every game there is, as posters pasted edge to edge. */
export function PosterWall({ onPick, flag, off, chosen }: { onPick: (id: GameId) => void; flag?: (game: Game) => ReactNode; off?: (game: Game) => string | null; chosen?: GameId | null }) {
  return (
    <div className="collage grid-flow-dense">
      {GAMES.map((game, i) => (
        <Poster key={game.id} game={game} i={i} onPick={onPick} flag={flag?.(game)} off={off?.(game)} chosen={chosen === game.id} className={SPANS[game.span]} />
      ))}
    </div>
  )
}
