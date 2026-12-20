import { Link } from 'react-router-dom'

import { Piece } from '@/components/coven/Pieces'

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <main className="day relative isolate grid min-h-svh place-items-center overflow-hidden bg-teal px-6 text-center">
      <svg viewBox="0 0 900 420" aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[46%] w-full">
        {/* A king, toppled. */}
        <Piece kind="king" x={330} y={350} scale={1.7} tone="cobalt" turn={82} shadow={false} />
        <Piece kind="pawn" x={690} y={392} scale={1.2} tone="butter" />
      </svg>
      <div className="pb-[26svh]">
        <h1 className="font-poster text-[clamp(2.8rem,9vw,7rem)]">No such square</h1>
        <p className="mx-auto mt-3 max-w-[40ch] text-[1.08rem]">There’s nothing at this address. The link may be mistyped, or the page has moved.</p>
        <Link to="/" className="piece piece-butter mt-7 inline-flex min-h-13 items-center rounded-[1.3rem] px-8 font-semibold">Back to the start</Link>
      </div>
    </main>
  )
}
