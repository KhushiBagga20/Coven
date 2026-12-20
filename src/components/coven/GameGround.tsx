import { GAMES, type GameId } from './games'
import { Grain } from './Pieces'

/**
 * The table a game is played on: one flat colour and a faint board.
 *
 * Nothing in it moves. What moves during a game should be the game.
 */
export function GameGround({ id }: { id: GameId }) {
  const dark: Partial<Record<GameId, [string, string]>> = {
    trivia: ['#2f3f92', '#35469c'],
    songquiz: ['#2f3f92', '#35469c'],
    truthdare: ['#46295f', '#4d2f67'],
  }
  const [ground, check] = dark[id] ?? ['#1d5560', '#225c67']
  return (
    <div aria-hidden data-game={GAMES.find((game) => game.id === id)?.title} className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ background: ground }}>
      <span className="board absolute inset-x-[-10%] bottom-0 h-[34%] origin-bottom [transform:perspective(620px)_rotateX(46deg)_scaleX(1.5)]" style={{ ['--board-a' as string]: check, ['--board-b' as string]: 'transparent', ['--square' as string]: '6rem' }} />
      <Grain />
    </div>
  )
}
