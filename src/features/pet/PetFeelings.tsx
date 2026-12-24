import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { Glyph } from '@/features/pet/things'
import type { Pet } from '@/features/pet/types'
import { cn } from '@/lib/utils'

const first = (name: string) => name.split(' ')[0] ?? name

export type Feeling = { key: string; title: string; line: string; short: string; sorry?: boolean; progress?: { have: number; need: number } }

/**
 * What it feels about the person looking at it, in words.
 *
 * Personal on purpose: the one it is upset with gets "say sorry" and then a
 * row of hearts to fill; everyone else just sees what is going on and who
 * caused it. Nothing for a pet with nothing on its mind.
 */
export function feelingFor(pet: Pet, selfId: string | undefined): Feeling | null {
  const { name } = pet
  const mine = pet.grudges.find((g) => g.id === selfId)
  if (pet.away) {
    const back = `Back in ${Math.max(1, Math.ceil((pet.away.until - Date.now()) / 60_000))} min`
    return pet.away.because.id === selfId
      ? { key: 'away-me', title: `${name} has walked out`, line: `That was one poke too many. ${back}, or sooner if you say sorry.`, short: `${name} walked out. ${back}, or say sorry.`, sorry: true }
      : { key: 'away', title: `${name} needs some space`, line: `${first(pet.away.because.name)} poked it too much. ${back}.`, short: `${name} needs some space. ${back}.` }
  }
  if (mine && mine.level !== 'wary') {
    return mine.sorry
      ? { key: 'amends', title: 'Nearly friends again', line: `Stroke ${name}, or bring something to eat.`, short: `Making up: stroke ${name}, or bring food.`, progress: { have: Math.min(mine.amends, mine.need), need: mine.need } }
      : { key: 'upset', title: `${name} is upset with you`, line: 'Say sorry first. Then a little kindness will fix it.', short: `${name} is upset with you.`, sorry: true }
  }
  if (pet.pose === 'corner') {
    const who = pet.grudges[0]
    return { key: 'corner', title: `${name} is sulking`, line: `${who ? `${first(who.name)} poked it too much. ` : ''}Be gentle.`, short: `${name} is sulking. Be gentle.` }
  }
  return null
}

/** The same, as a small note under the pet in the corner. */
export function PetFeelings({ pet, selfId, onSorry }: { pet: Pet; selfId: string | undefined; onSorry: () => void }) {
  const [, tick] = useState(0)
  /* "Back in 12 min" counts down while it is open. */
  useEffect(() => {
    if (!pet.away) return
    const timer = window.setInterval(() => tick((n) => n + 1), 30_000)
    return () => window.clearInterval(timer)
  }, [pet.away])
  const note = feelingFor(pet, selfId)
  return (
    <AnimatePresence mode="popLayout">
      {note && (
        <motion.div key={note.key} role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.25 }} className="mt-2 flex max-w-48 flex-col items-center gap-2 rounded-[0.9rem] bg-deep px-3 py-2.5 text-center shadow-[0_0_0_1px_var(--color-line)]">
          <span className="leading-snug text-mist">{note.short}</span>
          {note.progress && <span role="img" aria-label={`${note.progress.have} of ${note.progress.need} hearts`} className="flex gap-1">{Array.from({ length: note.progress.need }, (_, i) => <Glyph key={i} name="heart" className={cn('size-5', i >= note.progress!.have && 'opacity-25 grayscale')} />)}</span>}
          {note.sorry && <button type="button" onClick={onSorry} className="btn btn-main btn-small">Say sorry</button>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
