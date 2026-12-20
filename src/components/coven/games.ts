/**
 * The games shelf: what each game is called, how many it takes, and its poster.
 *
 * `id`s are the server's. Adding a game here without adding it there would put
 * a box on the shelf with nothing in it, so this list only ever holds games
 * the room can really start.
 */
export type GameId = 'mafia' | 'truthdare' | 'draw' | 'knowme' | 'trivia' | 'songquiz' | 'penfight' | 'geo' | 'fightkaro' | 'wordle'

export type Game = { id: GameId; title: string; line: string; lo: number; hi: number; label: string; ground: string; type: string; accent: string; span: 'wide' | 'tall' | 'square' }

const INK = 'var(--color-ink)'
const PAPER = 'var(--color-paper)'

export const GAMES: Game[] = [
  { id: 'mafia', title: 'Mafia', line: 'Bombay, 1956. Someone here works for the Family. Find them before morning.', lo: 1, hi: 12, label: '1 to 12 players', ground: 'var(--color-lagoon-deep)', type: 'var(--color-butter)', accent: 'var(--color-butter)', span: 'wide' },
  { id: 'geo', title: 'Somewhere', line: 'A street, a sign, a feeling. Find your place in the world.', lo: 1, hi: 12, label: '1 to 12 players', ground: 'var(--color-powder)', type: INK, accent: 'var(--color-teal)', span: 'tall' },
  { id: 'draw', title: 'Draw & guess', line: 'One draws, everyone races to guess.', lo: 2, hi: 99, label: '2 or more', ground: 'var(--color-butter)', type: INK, accent: 'var(--color-cobalt)', span: 'square' },
  { id: 'trivia', title: 'Live trivia', line: 'Bollywood, cricket, films, everything. Fastest wins.', lo: 1, hi: 99, label: '1 or more', ground: 'var(--color-cobalt)', type: PAPER, accent: 'var(--color-mint)', span: 'square' },
  { id: 'songquiz', title: 'Guess the song', line: 'A few seconds of a track. Name it first.', lo: 1, hi: 99, label: '1 or more', ground: 'var(--color-lavender)', type: INK, accent: 'var(--color-plum)', span: 'tall' },
  { id: 'truthdare', title: 'Truth or dare', line: 'The game picks the questions. You pick how spicy.', lo: 2, hi: 99, label: '2 or more', ground: 'var(--color-plum)', type: 'var(--color-rose)', accent: 'var(--color-rose)', span: 'square' },
  { id: 'knowme', title: 'How well do you know me?', line: 'Answer about yourself. They guess. Truth comes out.', lo: 2, hi: 99, label: '2 or more', ground: 'var(--color-mint)', type: INK, accent: 'var(--color-lagoon)', span: 'wide' },
  { id: 'penfight', title: 'Pen fight', line: 'A last-bench rivalry. Flick, spin, stay on the desk.', lo: 1, hi: 2, label: '1 or 2 players', ground: 'var(--color-teal)', type: INK, accent: 'var(--color-ink)', span: 'square' },
  { id: 'wordle', title: 'Wordle', line: 'Same word for everyone. Six tries. First to crack it wins.', lo: 1, hi: 12, label: '1 to 12 players', ground: 'var(--color-cream)', type: INK, accent: 'var(--color-cobalt)', span: 'square' },
  { id: 'fightkaro', title: 'FightKaro', line: 'Sansad Showdown. Pick your politician. Settle it in the ring.', lo: 1, hi: 2, label: 'Solo or 2 players', ground: 'var(--color-peri)', type: INK, accent: 'var(--color-butter)', span: 'wide' },
]

export const isGameId = (id: string | null | undefined): id is GameId => GAMES.some((game) => game.id === id)
