import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { GameArt } from '@/components/coven/GameArt'
import { GAMES } from '@/components/coven/games'
import { Card, Counter, Die, Grain, Hills, Piece } from '@/components/coven/Pieces'
import { Wordmark } from '@/components/coven/Wordmark'
import { Mobius } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { randomAvatar } from '@/features/avatar/codec'
import { Standing } from '@/features/avatar/Portrait'
import { cn } from '@/lib/utils'
import { REGULARS } from './FrontDoor'

/** What goes on inside, as a page from the collage. */
export function Activities() {
  return (
    <section id="inside" className="day bg-cream px-3 py-16 md:px-6 md:py-24">
      <h2 className="font-poster mb-8 max-w-[14ch] px-2 text-[clamp(2.4rem,6vw,5.4rem)] md:mb-12 md:px-4">One table, four ways to spend an evening</h2>
      <div className="collage">
        <article className="tile col-span-12 flex min-h-[26rem] flex-col justify-between bg-lavender p-6 md:col-span-7 md:p-8">
          <div className="relative z-10 max-w-[30ch]">
            <h3 className="font-poster text-[clamp(2rem,4vw,3.6rem)]">Watch</h3>
            <p className="mt-2 text-[1.05rem]">YouTube, a video link, or a film you upload. One of you hits pause and it pauses for everyone.</p>
          </div>
          <svg viewBox="0 0 700 330" preserveAspectRatio="xMaxYMax meet" aria-hidden className="absolute inset-x-0 bottom-0 h-[76%] w-full overflow-visible">
            <path d="M250 330L700 210V330Z" fill="rgb(27 32 80 / 0.16)" />
            <rect x="240" y="30" width="400" height="236" rx="30" fill="var(--color-plum)" />
            <rect x="262" y="52" width="356" height="192" rx="18" fill="var(--color-butter)" />
            <circle cx="520" cy="128" r="42" fill="var(--color-rose)" />
            <path d="M262 214Q340 130 420 190T618 160V226q0 18 -18 18H280q-18 0 -18 -18z" fill="var(--color-teal)" />
            <path d="M262 232Q380 180 480 222T618 206V226q0 18 -18 18H280q-18 0 -18 -18z" fill="var(--color-lagoon)" />
            <path d="M330 266h220l22 34H308z" fill="var(--color-plum-deep)" />
            {[92, 178, 264, 350].map((x, i) => <Piece key={x} kind="pawn" x={x + 60} y={348} tone={(['cobalt', 'cream', 'teal', 'butter'] as const)[i]} scale={0.98} shadow={false} />)}
          </svg>
        </article>
        <article className="tile col-span-12 flex min-h-[26rem] flex-col bg-rose p-6 sm:col-span-6 md:col-span-5 md:p-8">
          <div className="relative z-10 max-w-[26ch]">
            <h3 className="font-poster text-[clamp(2rem,4vw,3.6rem)]">Listen</h3>
            <p className="mt-2 text-[1.05rem]">A shared queue, the record turning, and lyrics in time, heard together.</p>
          </div>
          <GameArt id="songquiz" className="absolute inset-x-0 bottom-0 h-[72%] w-full" />
        </article>
        <article className="tile col-span-12 flex min-h-[26rem] flex-col bg-mint p-6 sm:col-span-6 md:col-span-5 md:p-8">
          <div className="relative z-10 max-w-[28ch]">
            <h3 className="font-poster text-[clamp(2rem,4vw,3.6rem)]">Study</h3>
            <p className="mt-2 text-[1.05rem]">One timer for the room, a shelf for your documents, and problems to work through side by side.</p>
          </div>
          <svg viewBox="0 0 450 260" preserveAspectRatio="xMidYMax meet" aria-hidden className="absolute inset-x-0 bottom-0 h-[58%] w-full overflow-visible">
            {([['lagoon', 224, 300, -2], ['cobalt', 178, 258, 3], ['butter', 132, 276, -4]] as const).map(([tone, y, w, turn]) => (
              <g key={tone} transform={`translate(225 ${y}) rotate(${turn})`}>
                <rect x={-w / 2} y="-22" width={w} height="44" rx="10" fill={`var(--color-${tone})`} />
                <path d={`M${w / 2 - 54} -22h44q10 0 10 10v24q0 10 -10 10h-44z`} fill="var(--color-paper)" />
              </g>
            ))}
            <Counter x={170} y={114} tone="rose" stack={2} shadow={false} />
            <Piece kind="knight" x={268} y={110} tone="plum" scale={0.95} shadow={false} />
          </svg>
        </article>
        <article className="tile col-span-12 flex min-h-[26rem] flex-col bg-cobalt p-6 text-chalk md:col-span-7 md:p-8">
          <div className="relative z-10 max-w-[30ch]">
            <h3 className="font-poster text-[clamp(2rem,4vw,3.6rem)] text-butter">Play</h3>
            <p className="mt-2 text-[1.05rem]">{GAMES.length} games built for a room: lie to your friends, draw badly, flick a pen off a desk.</p>
          </div>
          <div aria-hidden className="absolute -bottom-12 right-4 flex md:right-8">
            {(['mafia', 'draw', 'trivia'] as const).map((id, i) => {
              const game = GAMES.find((entry) => entry.id === id)!
              return <span key={id} className="tile -ml-9 block h-72 w-44 !rounded-[1.6rem] shadow-[-0.5rem_0.3rem_0_0_rgb(27_32_80/0.4)] sm:w-52" style={{ background: game.ground, transform: `rotate(${(i - 1) * 6}deg) translateY(${Math.abs(i - 1) * 16}px)` }}><GameArt id={id} className="size-full" /></span>
            })}
          </div>
        </article>
      </div>
    </section>
  )
}

/** The wardrobe, working: these really are redrawn, not swapped for other pictures. */
export function Cast() {
  const [cast, setCast] = useState(() => REGULARS.map((regular) => regular.avatar))
  return (
    <section id="you" className="day relative isolate overflow-hidden bg-peri pb-52 pt-20 md:pb-80 md:pt-28">
      <div className="mx-auto max-w-5xl px-5 text-center">
        <h2 className="font-poster text-[clamp(2.4rem,6vw,5.4rem)]">Come as whoever you like</h2>
        <p className="mx-auto mt-4 max-w-[50ch] text-[1.08rem]">Hair, hats, coats, a pocket pawn. Your character is how friends see you in every space, down to how you wave hello.</p>
        <button type="button" onClick={() => setCast(cast.map(() => randomAvatar()))} className="piece piece-butter mt-6 min-h-14 rounded-[1.4rem] px-8 text-[1.08rem] font-semibold">Shuffle them</button>
      </div>
      <Hills className="absolute inset-x-0 bottom-0 -z-10 h-72 w-full md:h-[26rem]" height={480} fields={[
        { top: 130, lit: 'var(--color-lilac)', dark: 'var(--color-lavender)', phase: 0.9, columns: 18, rows: 6, wave: 40 },
        { top: 280, lit: 'var(--color-cobalt)', dark: 'var(--color-cobalt-deep)', phase: 3.8, columns: 15, rows: 5, wave: 22 },
      ]} />
      <div aria-hidden className="absolute inset-x-0 bottom-3 flex items-end justify-center md:bottom-8">
        {cast.map((avatar, i) => <Standing key={i} avatar={avatar} className={cn('-mx-5 h-52 md:-mx-4 md:h-80', i % 2 && 'mb-4 md:mb-8', i > 2 && 'hidden sm:block')} />)}
      </div>
    </section>
  )
}

export function OneSide() {
  return (
    <section className="grid items-center gap-8 bg-ink px-5 py-20 text-chalk md:grid-cols-2 md:px-12 md:py-28">
      <Mobius tone="night" size="min(84vw, 34rem)" className="mx-auto" />
      <div>
        <h2 className="font-poster text-[clamp(2.4rem,5.6vw,5rem)] text-butter">It only has one side</h2>
        <p className="mt-5 max-w-[46ch] text-[1.1rem] text-mist">That’s a Möbius strip. Walk along it and you’re never on the outside, which is roughly how a space works: everyone in it can play, pause, queue and deal. You’ll see it turning whenever something’s loading.</p>
        <p className="mt-4 max-w-[46ch] text-[1.1rem] text-mist">Spaces are private until you say otherwise. The code is the only way in, and the owner can change it at any time.</p>
      </div>
    </section>
  )
}

const QUESTIONS = [
  { q: 'Does everyone need an account?', a: 'Yes. It takes a name, an email and a password, and it’s how your character and your spaces stay yours. After that, a link or a code is all it takes to get into a friend’s space.' },
  { q: 'What can it actually play?', a: 'YouTube, a direct video link, or a file you upload. For Netflix and Prime Video there’s a browser extension that keeps everyone’s own player in step, so each person needs their own subscription.' },
  { q: 'How far out of step can it get?', a: 'Usually a fraction of a second. Small drift is corrected by running very slightly fast or slow. A bad connection shows up as buffering on that person’s screen, not everyone’s.' },
  { q: 'Does it work on a phone?', a: 'Yes, all of it. A bigger screen gives you more of the room. If your device can’t draw in 3D, everyone appears as pictures instead and everything else works the same.' },
  { q: 'What happens to a space we stop using?', a: 'It stays. The queue, the messages and the people are all there when you come back.' },
]

export function Questions() {
  return (
    <section id="questions" className="day bg-mint px-5 py-20 md:px-12 md:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-poster text-[clamp(2.4rem,5.4vw,4.8rem)]">Before you sit down</h2>
          <svg viewBox="0 0 300 220" aria-hidden className="mt-8 hidden h-56 overflow-visible lg:block"><Die x={84} y={200} tone="cobalt" pips="var(--color-paper)" scale={1.3} /><Card x={208} y={132} turn={12} scale={1.15} suit="club" /></svg>
        </div>
        <div className="flex flex-col gap-3">
          {QUESTIONS.map((item, i) => (
            <details key={item.q} open={i === 0} className="group rounded-[1.6rem] bg-paper px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center gap-4 text-[1.12rem] font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{item.q}</span>
                <Plus aria-hidden className="size-5 shrink-0 transition-transform duration-300 group-open:rotate-45" />
              </summary>
              <p className="mt-3 max-w-[62ch] text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function LastCall() {
  const { user } = useAuth()
  return (
    <footer className="day relative isolate overflow-hidden bg-butter px-5 pb-8 pt-20 text-center md:pt-28">
      <h2 className="font-poster mx-auto max-w-[12ch] text-[clamp(2.8rem,8vw,7.4rem)]">There’s a chair with your name on it</h2>
      <Link to={user ? '/dashboard' : '/?signup'} className="piece piece-cobalt mt-8 inline-flex min-h-15 items-center rounded-[1.5rem] px-10 text-[1.15rem] font-semibold">{user ? 'Go to your table' : 'Take a seat'}</Link>
      <svg viewBox="0 0 1200 210" aria-hidden className="mx-auto mt-12 block w-full max-w-6xl overflow-visible">
        {(['pawn', 'rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook', 'pawn'] as const).map((kind, i) => <Piece key={i} kind={kind} x={76 + i * 116} y={200} tone={(['cobalt', 'teal', 'plum', 'cream', 'rose', 'cobalt', 'lilac', 'lagoon', 'cream', 'teal'] as const)[i]} scale={1.06} />)}
      </svg>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink/15 pt-6">
        <Wordmark className="text-[1.7rem]" loop="var(--color-paper)" />
        <p className="text-[0.92rem]">© {new Date().getFullYear()} COVEN</p>
      </div>
      <Grain className="-z-10" />
    </footer>
  )
}
