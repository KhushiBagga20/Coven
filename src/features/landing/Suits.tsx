import { useState } from 'react'

import { GAMES } from '@/components/coven/games'
import type { Suit } from '@/features/deck/inks'
import { Pip } from '@/features/deck/pieces'
import { cn } from '@/lib/utils'

const DO: { suit: Suit; title: string; line: string; look: string }[] = [
  { suit: 'hearts', title: 'Watch', line: 'YouTube, a link, or a film you upload. One of you pauses and it pauses for everyone.', look: 'bg-hearts text-bone' },
  { suit: 'spades', title: 'Play', line: `${GAMES.length} games for a room: lie to your friends, draw badly, flick a pen off a desk.`, look: 'bg-abyss text-bone' },
  { suit: 'diamonds', title: 'Listen', line: 'One shared queue, with the words in time and nobody hogging the aux.', look: 'bg-bone text-hearts' },
  { suit: 'clubs', title: 'Study', line: 'One timer for everybody, a shelf for your documents, and problems to work through together.', look: 'bg-elevated text-bone' },
]

/** The four suits, edge to edge. Lean on one and it opens. */
export function Suits() {
  const [open, setOpen] = useState<Suit>('hearts')
  return (
    <section id="inside" aria-label="What you can do" className="flex h-svh min-h-[36rem] max-md:flex-col">
      {DO.map(({ suit, title, line, look }) => {
        const on = open === suit
        return (
          <button
            key={suit}
            type="button"
            aria-expanded={on}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(suit)}
            onFocus={() => setOpen(suit)}
            onClick={() => setOpen(suit)}
            className={cn('group relative min-h-0 min-w-0 basis-0 overflow-hidden text-left -outline-offset-8 transition-[flex-grow] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]', look, on ? 'grow-[3.4]' : 'grow')}
          >
            <span className={cn('absolute transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]', on ? '-right-[10%] -top-[14%] rotate-12 opacity-100 max-md:-right-[8%]' : 'right-5 top-5 opacity-90 md:left-6 md:right-auto md:top-7')}><Pip suit={suit} className={cn('transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]', on ? 'size-[72svh] max-md:size-[40svh]' : 'size-10')} /></span>
            <span className="absolute bottom-0 left-0 block p-5 md:p-7">
              <span className={cn('title title-xl block origin-bottom-left transition-[scale] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] md:text-[clamp(4rem,9.5vw,9.5rem)]', on ? 'scale-100' : 'scale-[0.4]')}>{title}</span>
              <span className={cn('block w-[min(26rem,80vw)] text-[1.15rem] font-medium leading-snug transition-[opacity,margin,max-height] duration-500', suit === 'diamonds' && 'text-press', on ? 'mt-4 max-h-28 opacity-100 delay-150' : 'mt-0 max-h-0 opacity-0')}>{line}</span>
            </span>
          </button>
        )
      })}
    </section>
  )
}
