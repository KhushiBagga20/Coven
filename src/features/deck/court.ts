/** The six pieces. A saved card stores a position in this list, so only ever add to the end. */
export const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const
export type Piece = (typeof PIECES)[number]
export const PIECE_NAMES: Record<Piece, string> = { pawn: 'Pawn', knight: 'Knight', bishop: 'Bishop', rook: 'Rook', queen: 'Queen', king: 'King' }
/** The corner letter, as players write them. A pawn has none in notation, so it gets its own. */
export const PIECE_LETTERS: Record<Piece, string> = { pawn: 'P', knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K' }
