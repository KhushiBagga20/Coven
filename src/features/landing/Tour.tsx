import { useState } from 'react'
import { Shuffle } from 'lucide-react'
import { Link } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { Wordmark } from '@/components/coven/Wordmark'
import { Mobius } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { CardText } from '@/features/club/SpaceTile'
import { CardMaker } from '@/features/deck/CardMaker'
import { CourtCard } from '@/features/deck/CourtCard'
import { SUIT_ORDER, SUITS, type Suit } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import { courtOf, randomCard, type PlayerCard } from '@/features/deck/player'
import { Disc } from '@/features/play/Disc'

const DO: { suit: Suit; title: string; line: string }[] = [
  { suit: 'hearts', title: 'Watch', line: 'YouTube, a link, or a film you upload. One of you pauses and it pauses for everyone.' },
  { suit: 'diamonds', title: 'Listen', line: 'One shared queue, with the words in time and nobody hogging the aux.' },
  { suit: 'spades', title: 'Play', line: `${GAMES.length} games for a room: lie to your friends, draw badly, flick a pen off a desk.` },
  { suit: 'clubs', title: 'Study', line: 'One timer for everybody, a shelf for your documents, and problems to work through together.' },
]

/** The four suits, and what each one stands for here. */
export function Activities() {
  return (
    <section id="inside" className="sheet py-16 lg:py-24">
      <h2 className="title title-xl max-w-[14ch]">Four suits, four ways to spend <span className="marked [--mark:var(--color-hearts)]">an evening</span></h2>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:pb-10">
        {DO.map(({ suit, title, line }) => (
          <li key={suit} className="dots flex min-h-72 flex-col justify-between gap-8 rounded-b-[1.25rem] rounded-t-[4.5rem] p-6 pt-7 text-press sm:min-h-88 lg:even:translate-y-10" style={{ background: SUITS[suit].ink }}>
            <span className="grid size-24 place-items-center rounded-full bg-press" style={{ color: SUITS[suit].ink }}><Pip suit={suit} className="size-11" /></span>
            <div><h3 className="title text-[2rem]">{title}</h3><p className="mt-2 text-[1.05rem]">{line}</p></div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Shelf() {
  return (
    <section aria-labelledby="shelf" className="overflow-hidden pb-16 lg:pb-24">
      <div className="sheet"><h2 id="shelf" className="title title-xl pb-9">The <span className="marked [--mark:var(--color-spades)]">games</span> deck</h2></div>
      <ul tabIndex={0} aria-label="Games" className="dealt scrollbar-none flex snap-x gap-6 overflow-x-auto scroll-px-(--edge) px-(--edge) pb-8 pt-4 [--edge:max(clamp(1.1rem,3.2vw,2.5rem),calc((100vw-80rem)/2+2.5rem))]">
        {GAMES.map((game) => (
          <li key={game.id} className="group w-[min(13.5rem,54vw)] shrink-0 snap-start"><span className="lift"><CourtCard court={game.court} /></span><CardText title={game.title}>{game.label}</CardText></li>
        ))}
      </ul>
    </section>
  )
}

/** The card maker, working. */
export function YourCard() {
  const [card, setCard] = useState<PlayerCard>({ piece: 1, suit: 0, cloth: 3, pattern: 2 })
  return (
    <section id="you" className="overflow-x-clip py-16 lg:py-24">
      <div className="sheet grid items-center gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="relative isolate mx-auto w-56 lg:w-[86%]"><Disc ink={SUITS[SUIT_ORDER[card.suit]!].ink} className="absolute left-1/2 top-1/2 -z-10 w-[126%] -translate-x-1/2 -translate-y-1/2 transition-colors duration-300" /><span className="lift -rotate-3"><CourtCard court={courtOf(card)} /></span></div>
        <div>
          <h2 className="title title-xl">Be a <span className="marked [--mark:var(--color-clubs)]">card</span></h2>
          <p className="mt-3 max-w-[46ch] text-[1.1rem] text-mist">Pick a piece, a suit and a robe. It’s how friends see you at every table. Have a go.</p>
          <CardMaker card={card} onChange={setCard} className="mt-8" />
          <button type="button" onClick={() => setCard(randomCard())} className="btn mt-8"><Shuffle aria-hidden className="size-5" /> Deal me one</button>
        </div>
      </div>
    </section>
  )
}

const QUESTIONS = [
  { q: 'Does everyone need an account?', a: 'Yes. It takes a name, an email and a password, and it’s how your card and your spaces stay yours. After that, a link is all it takes to get into a friend’s space.' },
  { q: 'Who can get in?', a: 'Only people with the code. Spaces are private until you say otherwise, and whoever made one can change its code.' },
  { q: 'What can it play?', a: 'YouTube, a direct video link, or a file you upload. For Netflix and Prime Video there’s a browser extension that keeps everyone’s own player in step, so each person needs their own subscription.' },
  { q: 'Does it work on a phone?', a: 'Yes, all of it.' },
  { q: 'What happens to a space we stop using?', a: 'It stays. The queue, the messages and the people are all there when you come back.' },
]

export function Questions() {
  return (
    <section id="questions" className="sheet grid items-start gap-x-16 gap-y-10 py-16 lg:grid-cols-[1fr_1.5fr] lg:py-24">
      <div>
        <h2 className="title title-xl"><span className="marked [--mark:var(--color-diamonds)]">Fair</span> questions</h2>
        <Mobius size="min(60vw, 17rem)" className="mt-6 max-lg:hidden" />
      </div>
      <div className="space-y-2.5">
        {QUESTIONS.map((item, i) => (
          <details key={item.q} open={i === 0} className="panel group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-[1.5rem] px-6 py-5 text-[1.1rem] font-semibold [&::-webkit-details-marker]:hidden">
              {item.q}
              <span aria-hidden className="relative size-4 shrink-0 before:absolute before:inset-x-0 before:top-1/2 before:h-0.5 before:-translate-y-1/2 before:bg-chalk after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-chalk after:transition-transform group-open:after:scale-y-0" />
            </summary>
            <p className="max-w-[62ch] px-6 pb-6 text-mist">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function LastCall() {
  const { user } = useAuth()
  return (
    <footer className="sheet pb-8">
      <div className="flex flex-wrap items-center justify-between gap-8 dots rounded-[1.75rem] bg-clubs p-8 text-press sm:p-12">
        <h2 className="title title-xl max-w-[12ch]">There’s a card with your name on it</h2>
        <Link to={user ? '/dashboard' : '/?signup'} className="btn min-h-14 [--key:var(--color-press)] px-7 text-[1.1rem] text-bone">{user ? 'Go to your table' : 'Start a table'}</Link>
      </div>
      <div className="mt-8 flex items-center justify-between gap-4 text-dusk"><Wordmark className="text-[1.35rem] text-chalk" /><p>© {new Date().getFullYear()}</p></div>
    </footer>
  )
}
