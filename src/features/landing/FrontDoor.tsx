import { Link } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { CourtCard, type Court } from '@/features/deck/CourtCard'
import { SUITS } from '@/features/deck/inks'
import { Board } from '@/features/play/Board'
import { Chip, Disc } from '@/features/play/Disc'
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
    <section className="relative isolate overflow-x-clip">
      <Board className="[mask-image:linear-gradient(#000_70%,transparent)]" />
      <div className="sheet grid min-h-[calc(100svh-var(--bar)-5rem)] content-center items-center gap-x-10 gap-y-12 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <h1 className="title text-[clamp(3rem,7vw,6rem)] font-extrabold leading-[1] tracking-[-0.04em]">Deal your <span className="whitespace-nowrap"><span className="stuck">friends</span> in</span></h1>
        <p className="mt-6 max-w-[36ch] text-[1.2rem] text-mist">One private table to play, watch, listen and study at, wherever everyone is.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={user ? '/dashboard' : '/?signup'} className="btn btn-main min-h-14 px-7 text-[1.1rem]">{user ? 'Go to your table' : 'Start a table'}</Link>
          {!user && <Link to="/?signin" className="btn min-h-14 px-6 text-[1.1rem]">Sign in</Link>}
        </div>
      </div>
      <div aria-hidden className="relative isolate mx-auto w-full max-w-[36rem]">
        <Disc ink={SUITS.spades.ink} className="absolute left-1/2 top-1/2 -z-10 w-[min(88%,30rem)] -translate-x-1/2 -translate-y-1/2" />
        <Chip suit="hearts" className="absolute left-[2%] top-[4%] w-[clamp(3.6rem,15%,5.4rem)] -rotate-12" />
        <Chip suit="diamonds" className="absolute right-[3%] top-[1%] w-[clamp(3.2rem,13%,4.6rem)] rotate-[18deg]" />
        <Chip suit="clubs" className="absolute -bottom-[4%] right-[7%] z-10 w-[clamp(3.8rem,16%,5.8rem)] rotate-6" />
        <div className="fan mx-auto h-[clamp(18rem,58vw,29rem)] w-full [--card:clamp(7.4rem,23vw,12.6rem)] [--n:5] [--spread:12deg]">
          {HAND.map((court, i) => <span key={i} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={court} /></span></span>)}
        </div>
      </div>
      </div>
    </section>
  )
}
