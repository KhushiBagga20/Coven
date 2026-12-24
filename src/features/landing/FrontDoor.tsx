import { Link } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { CourtCard, type Court } from '@/features/deck/CourtCard'
import type { CSSVars } from '@/lib/utils'

const HAND: Court[] = [
  { piece: 'rook', suit: 'spades', cloth: '#ffc83d', pattern: 'scales' },
  { piece: 'knight', suit: 'clubs', cloth: '#1f5c4a', pattern: 'rays' },
  { piece: 'queen', suit: 'hearts', cloth: '#8f9bff', pattern: 'checks' },
  { piece: 'king', suit: 'diamonds', cloth: '#7fd6a4', pattern: 'harlequin' },
  { piece: 'bishop', suit: 'spades', cloth: '#ff7fae', pattern: 'stripes' },
]

/** The first thing anybody sees: a hand, being picked up. */
export function FrontDoor() {
  const { user } = useAuth()
  return (
    <section className="sheet grid min-h-[calc(100svh-var(--bar))] content-center items-center gap-x-10 gap-y-14 overflow-x-clip py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <h1 className="title text-[clamp(3rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.04em]">Deal your friends&nbsp;in</h1>
        <p className="mt-6 max-w-[36ch] text-[1.2rem] text-mist">One private table to play, watch, listen and study at, wherever everyone is.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={user ? '/dashboard' : '/?signup'} className="btn btn-main min-h-14 px-7 text-[1.1rem]">{user ? 'Go to your table' : 'Start a table'}</Link>
          {!user && <Link to="/?signin" className="btn min-h-14 px-6 text-[1.1rem]">Sign in</Link>}
        </div>
      </div>
      <div aria-hidden className="fan mx-auto h-[clamp(19rem,60vw,31rem)] w-full [--card:clamp(7.6rem,25vw,14.5rem)] [--n:5] [--spread:13deg]">
        {HAND.map((court, i) => <span key={i} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={court} /></span></span>)}
      </div>
    </section>
  )
}
