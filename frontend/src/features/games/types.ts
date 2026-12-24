import type { PenMatch } from '@backend/games/penfight'
export type { Position as WirePen } from '@backend/games/penfight.physics'
export type { Player as GamePlayer, PenStyle } from '@backend/games/penfight'
export type GameSnapshot = PenMatch & { roomId: string; serverNow: number; receivedAt: number }
