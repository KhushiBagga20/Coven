import { Link } from 'react-router-dom'

import { CardBack } from '@/features/deck/CourtCard'

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <main className="sheet flex min-h-svh flex-col items-center justify-center py-12 text-center">
      <span className="lift w-40 rotate-6"><CardBack /></span>
      <h1 className="title title-xl mt-10">This card isn’t in the deck</h1>
      <p className="mt-4 text-[1.1rem] text-mist">The link may be mistyped, or the page has moved.</p>
      <Link to="/" className="btn btn-main mt-7">Back to the start</Link>
    </main>
  )
}
