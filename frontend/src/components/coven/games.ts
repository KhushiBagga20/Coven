import type { Court } from '@/features/deck/CourtCard'

/**
 * The games shelf: what each game is called and how many it takes.
 *
 * `id`s are the server's. Adding a game here without adding it there would put
 * an empty box on the shelf, so this only ever lists games a space can start.
 */
export type GameId = 'mafia' | 'truthdare' | 'draw' | 'knowme' | 'trivia' | 'songquiz' | 'penfight' | 'geo' | 'fightkaro' | 'wordle'

export type Game = { id: GameId; title: string; line: string; /** What you do, in one breath. */ how: string; lo: number; hi: number; label: string; court: Court }

export const GAMES: Game[] = [
  { id: 'mafia', title: 'Mafia', line: 'Bombay, 1956. Someone here works for the Family. Find them before morning.', how: 'Find the killer before morning.', lo: 1, hi: 12, label: '1 to 12 players', court: { piece: 'king', suit: 'hearts', cloth: '#1b1616', pattern: 'checks', prop: 'hat' } },
  { id: 'trivia', title: 'Live Trivia', line: 'Bollywood, cricket, films, everything. Fastest wins.', how: 'Four answers. Fastest right one wins.', lo: 1, hi: 99, label: 'Any number', court: { piece: 'queen', suit: 'spades', cloth: '#d61a2c', pattern: 'stripes', prop: 'question' } },
  { id: 'draw', title: 'Draw & Guess', line: 'One draws, everyone races to guess.', how: 'One draws, everyone guesses.', lo: 2, hi: 99, label: '2 or more', court: { piece: 'bishop', suit: 'diamonds', cloth: '#1b1616', pattern: 'harlequin', prop: 'pencil' } },
  { id: 'songquiz', title: 'Guess the Song', line: 'A few seconds of a track. Name it first.', how: 'Name the track from a few seconds.', lo: 1, hi: 99, label: 'Any number', court: { piece: 'knight', suit: 'clubs', cloth: '#d61a2c', pattern: 'rays', prop: 'record' } },
  { id: 'geo', title: 'Somewhere', line: 'A street, a sign, a feeling. Find your place in the world.', how: 'Work out where in the world you are.', lo: 1, hi: 12, label: '1 to 12 players', court: { piece: 'rook', suit: 'spades', cloth: '#e9a83a', pattern: 'scales', prop: 'pin' } },
  { id: 'truthdare', title: 'Truth or Dare', line: 'The game picks the questions. You pick how spicy.', how: 'Spin it. Answer, or do it.', lo: 2, hi: 99, label: '2 or more', court: { piece: 'queen', suit: 'hearts', cloth: '#f5eee1', pattern: 'dots', prop: 'bottle' } },
  { id: 'knowme', title: 'How Well Do You Know Me?', line: 'Answer about yourself. They guess. Truth comes out.', how: 'You answer. They guess what you said.', lo: 2, hi: 99, label: '2 or more', court: { piece: 'pawn', suit: 'diamonds', cloth: '#6d0f1a', pattern: 'checks', prop: 'eye' } },
  { id: 'wordle', title: 'Wordle', line: 'Same word for everyone. Six tries. First to crack it wins.', how: 'Six tries at the same word.', lo: 1, hi: 12, label: '1 to 12 players', court: { piece: 'rook', suit: 'clubs', cloth: '#1b1616', pattern: 'stripes', prop: 'tiles' } },
  { id: 'penfight', title: 'Pen Fight', line: 'A last-bench rivalry. Flick, spin, stay on the desk.', how: 'Flick their pen off the desk.', lo: 1, hi: 2, label: '1 or 2 players', court: { piece: 'bishop', suit: 'hearts', cloth: '#6d0f1a', pattern: 'harlequin', prop: 'pens' } },
  { id: 'fightkaro', title: 'FightKaro', line: 'Sansad Showdown. Pick your politician. Settle it in the ring.', how: 'Pick a politician. Settle it in the ring.', lo: 1, hi: 2, label: '1 or 2 players', court: { piece: 'knight', suit: 'spades', cloth: '#f5eee1', pattern: 'rays', prop: 'glove' } },
]

export const gameById = (id: string | null | undefined) => GAMES.find((game) => game.id === id) ?? null
export const isGameId = (id: string | null | undefined): id is GameId => gameById(id) !== null
