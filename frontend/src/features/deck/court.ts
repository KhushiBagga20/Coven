/** The six pieces. A saved card stores a position in this list, so only ever add to the end. */
export const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'] as const
export type Piece = (typeof PIECES)[number]
