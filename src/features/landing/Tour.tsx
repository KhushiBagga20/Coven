import { useState } from 'react'
import { Link } from 'react-router-dom'

import { GAMES } from '@/components/coven/games'
import { Print } from '@/components/coven/Print'
import { Wordmark } from '@/components/coven/Wordmark'
import { Mobius } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { randomAvatar } from '@/features/avatar/codec'
import { Standing } from '@/features/avatar/Portrait'
import { cn } from '@/lib/utils'
import { REGULARS } from './regulars'

const DO = [
  { print: 'do-watch', title: 'Watch', line: 'YouTube, a video link, or a film you upload. One of you pauses and it pauses for everyone.' },
  { print: 'do-listen', title: 'Listen', line: 'One shared queue, with the lyrics in time and nobody hogging the aux.' },
  { print: 'do-play', title: 'Play', line: `${GAMES.length} games made for a room: lie to your friends, draw badly, flick a pen off a desk.` },
  { print: 'do-study', title: 'Study', line: 'One timer for everybody, a shelf for your documents, and problems to work through together.' },
]

export function Activities() {
  return (
    <section id="inside" className="sheet">
      <div className="rule py-12 lg:py-16">
        <h2 className="title title-l max-w-[18ch]">Four ways to spend an evening</h2>
        <ul className="mt-10 grid gap-x-7 gap-y-12 sm:grid-cols-2">
          {DO.map((entry, i) => (
            <li key={entry.title} className={cn(i % 2 === 1 && 'sm:mt-16')}>
              <Print name={entry.print} className="aspect-[4/3]" />
              <h3 className="title title-m mt-5">{entry.title}</h3>
              <p className="mt-2 max-w-[46ch] text-mist">{entry.line}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Shelf() {
  return (
    <section aria-labelledby="shelf" className="overflow-hidden">
      <div className="sheet">
        <h2 id="shelf" className="title title-l rule pb-9 pt-12 lg:pt-16">On the games shelf</h2>
      </div>
      <ul data-lenis-prevent className="scrollbar-none flex snap-x gap-5 overflow-x-auto scroll-px-(--edge) px-(--edge) [--edge:max(clamp(1.1rem,3.6vw,3rem),calc((100vw-86rem)/2+3rem))] pb-14" tabIndex={0} aria-label="Games">
        {GAMES.map((game) => (
          <li key={game.id} className="w-[min(17rem,62vw)] shrink-0 snap-start">
            <Print name={`game-${game.id}`} className="aspect-[3/4]" />
            <h3 className="title title-s mt-3.5">{game.title}</h3>
            <p className="mt-1 text-mist">{game.label}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const GROUND = ['var(--color-gold)', 'var(--color-vermilion)', 'var(--color-sky)', 'var(--color-pink)', 'var(--color-sage)', 'var(--color-lilac)']

/** The wardrobe, working: these are redrawn, not swapped for other pictures. */
export function Cast() {
  const [cast, setCast] = useState(() => REGULARS.map((regular) => regular.avatar))
  return (
    <section id="you" className="bg-ultra py-14 text-card lg:py-20">
      <div className="sheet">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="title title-l max-w-[14ch]">Come as whoever you like</h2>
            <p className="mt-4 max-w-[48ch] text-[1.1rem]">Hair, hats, coats, a pawn for your shoulder. Your character is how friends see you in every space, down to the way you wave.</p>
          </div>
          <button type="button" onClick={() => setCast(cast.map(() => randomAvatar()))} className="btn border-card bg-card text-press hover:bg-press hover:text-card">Dress them again</button>
        </div>
        <div aria-hidden className="mt-12 flex gap-3 sm:gap-5">
          {cast.map((avatar, i) => (
            <span key={i} className={cn('relative block aspect-[0.4] min-w-0 flex-1 overflow-hidden rounded-full border-[1.5px] border-press', i > 3 && 'max-sm:hidden')} style={{ background: GROUND[i] }}>
              <Standing avatar={avatar} className="absolute inset-x-[-30%] bottom-[5%] h-[84%] w-[160%] max-w-none" />
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

export function OneSide() {
  return (
    <section className="night">
      <div className="sheet grid items-center gap-10 py-14 md:grid-cols-2 lg:py-20">
        <Mobius tone="night" size="min(80vw, 30rem)" className="mx-auto" />
        <div>
          <h2 className="title title-l">It only has one side</h2>
          <p className="mt-5 max-w-[44ch] text-[1.1rem] text-mist">Walk along a Möbius strip and you’re never on the outside of it. A space works about the same way: everyone in it can play, pause, queue and deal.</p>
          <p className="mt-4 max-w-[44ch] text-[1.1rem] text-mist">They’re private until you say otherwise. The code is the only way in, and whoever made the space can change it.</p>
        </div>
      </div>
    </section>
  )
}

const QUESTIONS = [
  { q: 'Does everyone need an account?', a: 'Yes. It takes a name, an email and a password, and it’s how your character and your spaces stay yours. After that, a link is all it takes to get into a friend’s space.' },
  { q: 'What can it play?', a: 'YouTube, a direct video link, or a file you upload. For Netflix and Prime Video there’s a browser extension that keeps everyone’s own player in step, so each person needs their own subscription.' },
  { q: 'How far out of step does it get?', a: 'Usually a fraction of a second. Small drift is corrected by running very slightly fast or slow. A bad connection shows up as buffering on that person’s screen, not everyone’s.' },
  { q: 'Does it work on a phone?', a: 'Yes, all of it. If your device can’t draw in 3D, people appear as pictures instead and everything else works the same.' },
  { q: 'What happens to a space we stop using?', a: 'It stays. The queue, the messages and the people are all there when you come back.' },
]

export function Questions() {
  return (
    <section id="questions" className="sheet grid gap-x-14 gap-y-8 py-14 lg:grid-cols-[1fr_1.7fr] lg:py-20">
      <h2 className="title title-l">Fair questions</h2>
      <div>
        {QUESTIONS.map((item, i) => (
          <details key={item.q} open={i === 0} className="hair group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[1.15rem] font-semibold [&::-webkit-details-marker]:hidden">
              {item.q}
              <span aria-hidden className="relative size-4 shrink-0 before:absolute before:inset-x-0 before:top-1/2 before:h-[1.5px] before:-translate-y-1/2 before:bg-chalk after:absolute after:inset-y-0 after:left-1/2 after:w-[1.5px] after:-translate-x-1/2 after:bg-chalk after:transition-transform group-open:after:scale-y-0" />
            </summary>
            <p className="max-w-[62ch] pb-6 text-mist">{item.a}</p>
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
      <div className="rule flex flex-wrap items-end justify-between gap-8 py-14 lg:py-20">
        <h2 className="title title-xl max-w-[11ch]">There’s a chair with your name on it</h2>
        <Link to={user ? '/dashboard' : '/?signup'} className="btn btn-blue min-h-14 px-8 text-[1.1rem]">{user ? 'Go to your table' : 'Take a seat'}</Link>
      </div>
      <div className="hair flex items-center justify-between gap-4 pt-6">
        <Wordmark className="text-[1.4rem]" />
        <p className="text-mist">© {new Date().getFullYear()}</p>
      </div>
    </footer>
  )
}
