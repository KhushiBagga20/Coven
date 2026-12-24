import { Link } from 'react-router-dom'

import { CardBack } from '@/features/deck/CourtCard'
import { SUITS } from '@/features/deck/inks'
import { Board } from '@/features/play/Board'
import { Disc } from '@/features/play/Disc'

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <main className="relative isolate">
      <Board />
      <div className="sheet flex min-h-svh flex-col items-center justify-center py-12 text-center">
      <div className="relative isolate w-40"><Disc ink={SUITS.hearts.ink} className="absolute left-1/2 top-1/2 -z-10 w-[190%] -translate-x-1/2 -translate-y-1/2" /><span className="lift rotate-6"><CardBack /></span></div>
      <h1 className="title title-xl mt-20">This card isn’t in the deck</h1>
      <p className="mt-4 text-[1.1rem] text-mist">The link may be mistyped, or the page has moved.</p>
      <Link to="/" className="btn btn-main mt-7">Back to the start</Link>
      </div>
    </main>
  )
}
