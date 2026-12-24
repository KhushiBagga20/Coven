import { Link } from 'react-router-dom'

import { CardBack } from '@/features/deck/CourtCard'
import { Board } from '@/features/play/Board'
import { Tilt } from '@/features/play/Tilt'

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <main className="relative isolate">
      <Board />
      <div className="sheet flex min-h-svh flex-col items-center justify-center py-12 text-center">
      <Tilt className="w-44"><span className="lift rotate-6"><CardBack /></span></Tilt>
      <h1 className="title title-xl mt-14">This card isn’t in the deck</h1>
      <p className="mt-4 text-[1.1rem] text-mist">The link may be mistyped, or the page has moved.</p>
      <Link to="/" className="btn btn-main btn-big mt-7">Back to the start</Link>
      </div>
    </main>
  )
}
