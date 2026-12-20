import { Link } from 'react-router-dom'

import { Print } from '@/components/coven/Print'

/** Any address the app doesn't have. */
export function NotFoundPage() {
  return (
    <main className="sheet grid min-h-svh items-center gap-12 py-12 lg:grid-cols-2">
      <div>
        <h1 className="title title-xl">There’s no square here</h1>
        <p className="mt-5 max-w-[40ch] text-[1.15rem] text-mist">The link may be mistyped, or the page has moved.</p>
        <Link to="/" className="btn btn-blue mt-8">Back to the start</Link>
      </div>
      <Print name="page-lost" className="aspect-[4/3]" eager />
    </main>
  )
}
