/**
 * The games shelf: what each game is called and how many it takes.
 *
 * `id`s are the server's. Adding a game here without adding it there would put
 * an empty box on the shelf, so this only ever lists games a space can start.
 */
export type GameId = 'mafia' | 'truthdare' | 'draw' | 'knowme' | 'trivia' | 'songquiz' | 'penfight' | 'geo' | 'fightkaro' | 'wordle'

export type Game = { id: GameId; title: string; line: string; lo: number; hi: number; label: string }

export const GAMES: Game[] = [
  { id: 'mafia', title: 'Mafia', line: 'Bombay, 1956. Someone here works for the Family. Find them before morning.', lo: 1, hi: 12, label: '1 to 12 players' },
  { id: 'trivia', title: 'Live Trivia', line: 'Bollywood, cricket, films, everything. Fastest wins.', lo: 1, hi: 99, label: 'Any number' },
  { id: 'draw', title: 'Draw & Guess', line: 'One draws, everyone races to guess.', lo: 2, hi: 99, label: '2 or more' },
  { id: 'songquiz', title: 'Guess the Song', line: 'A few seconds of a track. Name it first.', lo: 1, hi: 99, label: 'Any number' },
  { id: 'geo', title: 'Somewhere', line: 'A street, a sign, a feeling. Find your place in the world.', lo: 1, hi: 12, label: '1 to 12 players' },
  { id: 'truthdare', title: 'Truth or Dare', line: 'The game picks the questions. You pick how spicy.', lo: 2, hi: 99, label: '2 or more' },
  { id: 'knowme', title: 'How Well Do You Know Me?', line: 'Answer about yourself. They guess. Truth comes out.', lo: 2, hi: 99, label: '2 or more' },
  { id: 'wordle', title: 'Wordle', line: 'Same word for everyone. Six tries. First to crack it wins.', lo: 1, hi: 12, label: '1 to 12 players' },
  { id: 'penfight', title: 'Pen Fight', line: 'A last-bench rivalry. Flick, spin, stay on the desk.', lo: 1, hi: 2, label: '1 or 2 players' },
  { id: 'fightkaro', title: 'FightKaro', line: 'Sansad Showdown. Pick your politician. Settle it in the ring.', lo: 1, hi: 2, label: '1 or 2 players' },
]

export const gameById = (id: string | null | undefined) => GAMES.find((game) => game.id === id) ?? null
export const isGameId = (id: string | null | undefined): id is GameId => gameById(id) !== null
