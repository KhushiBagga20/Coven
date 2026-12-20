import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { GameArt } from '@/components/coven/GameArt'
import { GAMES, type GameId } from '@/components/coven/games'
import { Card, Piece } from '@/components/coven/Pieces'
import { Sheet } from '@/components/coven/Sheet'
import { SpaceArt, spaceLook } from '@/components/coven/SpaceArt'
import { CreateForm } from '@/features/club/DoorForms'
import { PosterWall } from '@/features/club/PosterWall'
import { hereLine } from '@/features/club/SpaceTile'
import { useClub } from '@/features/club/useClubState'
import { dashboardPath } from '@/lib/routes'

/**
 * The games cupboard. Games are played in a space, so choosing one here asks
 * where, then opens it there with everybody who is in.
 */
export default function GamesPage() {
  const { rooms, create } = useClub()
  const navigate = useNavigate()
  const [picked, setPicked] = useState<GameId | null>(null)
  const game = GAMES.find((entry) => entry.id === picked)
  const spaces = [...rooms].sort((a, b) => b.online.length - a.online.length)
  const play = (roomId: string) => navigate(`${dashboardPath(roomId, 'games')}?game=${picked}`)

  return (
    <div className="px-3 pb-10 pt-28 md:px-6 md:pt-32">
      <div className="relative mb-8 flex items-end justify-between px-2 md:mb-12 md:px-4">
        <div>
          <h1 className="font-poster text-[clamp(3rem,9vw,8.5rem)] text-butter">What are we playing?</h1>
          <p className="mt-4 max-w-[44ch] text-[1.05rem] text-powder">Pick a poster, then pick where. Everyone in that space is dealt in.</p>
        </div>
        <svg viewBox="0 0 300 220" aria-hidden className="hidden h-52 shrink-0 overflow-visible lg:block">
          <Card x={74} y={132} turn={-18} scale={1.05} suit="club" shadow="rgb(0 0 0 / 0.2)" />
          <Card x={142} y={122} turn={4} scale={1.05} tone="butter" suit="diamond" shadow="rgb(0 0 0 / 0.2)" />
          <Piece kind="queen" x={240} y={214} tone="lilac" scale={1.2} shadow="rgb(0 0 0 / 0.2)" />
        </svg>
      </div>

      <PosterWall onPick={setPicked} />

      <section className="mx-2 mt-14 flex flex-col gap-4 rounded-[2.25rem] border-[3px] border-dashed border-powder/30 p-7 md:mx-4 md:flex-row md:items-center md:gap-10">
        <h2 className="font-poster shrink-0 text-[2.1rem] text-mint">Not in the box yet</h2>
        <p className="max-w-[64ch] text-[1rem] text-powder">Chess and card games need rules on the server before anyone can sit down to them, so they aren’t on the shelf. They’ll get their posters when they’re real.</p>
      </section>

      <Sheet open={!!game} onClose={() => setPicked(null)} title={game?.title ?? ''} lead={game ? `${game.line} ${game.label}.` : undefined}>
        {game && (
          <div className="grid gap-6 sm:grid-cols-[13rem_1fr]">
            <div className="tile hidden aspect-[0.8] sm:block" style={{ background: game.ground }}><GameArt id={game.id} className="size-full" /></div>
            {spaces.length === 0 ? (
              <div>
                <p className="mb-5 font-medium">You need a space to play in. Make one and you’ll go straight to the game.</p>
                <CreateForm onCreate={async (input) => play((await create(input)).id)} />
              </div>
            ) : (
              <div>
                <h3 className="mb-3 font-semibold">Where are we playing?</h3>
                <ul className="flex flex-col gap-2.5">
                  {spaces.map((room) => (
                    <li key={room.id}>
                      <button type="button" onClick={() => play(room.id)} className="piece piece-cream flex w-full items-center gap-4 rounded-[1.4rem] p-2.5 text-left">
                        <span className="size-14 shrink-0 overflow-hidden rounded-[1rem]" style={{ background: spaceLook(room.type, room.id).ground }}><SpaceArt type={room.type} id={room.id} className="size-full" /></span>
                        <span className="min-w-0"><span className="block truncate text-[1.1rem] font-semibold">{room.name}</span><span className="block text-[0.92rem] text-ink-soft">{hereLine(room) ?? 'Nobody in just now'}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
