import { FaceOf } from '@/features/deck/Face'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'

import { EMOTES, QUICK_EMOTES, THROWABLES, TOYS, throwById } from '@/features/fun/catalog'
import { describe } from '@/features/fun/describe'
import { ThrowArt } from '@/features/fun/ThrowArt'
import type { FunEvent } from '@/features/fun/useFun'
import { cn } from '@/lib/utils'

type Person = { id: string; name: string }
type Tab = 'emotes' | 'throw' | 'toys'

/**
 * Reacting across the table: the four everyday emotes, and everything else
 * behind "More". The first nine are also on the number keys.
 */
export function FunDock({
  others,
  events,
  youId,
  enabled,
  onEmote,
  onThrow,
  onToy,
}: {
  /** Everyone in the room except you — the people you can throw things at. */
  others: Person[]
  events: FunEvent[]
  youId: string | null
  /** False while an activity covers the hub, so the keys stay with it. */
  enabled: boolean
  onEmote: (id: string) => void
  onThrow: (to: string, item: string) => void
  onToy: (toy: string, extra?: Record<string, unknown>) => void
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('emotes')
  const [item, setItem] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  /* 1–9 send the quick emotes, whenever the hub is on top and you are not
     typing. Modifier keys pass through, so browser shortcuts keep working. */
  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      const n = Number(event.key)
      if (Number.isInteger(n) && n >= 1 && n <= QUICK_EMOTES.length) {
        event.preventDefault()
        onEmote(QUICK_EMOTES[n - 1]!.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, onEmote])

  /* Escape or a click outside closes the panel and hands focus back. */
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onDown = (event: PointerEvent) => {
      const t = event.target as Node
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) setItem(null)
  }, [open])

  const throwItem = (id: string) => {
    if (others.length === 0) return
    /* With one other person there is only one place it can go. */
    if (others.length === 1) onThrow(others[0]!.id, id)
    else setItem(id)
  }

  /* What a screen reader hears: the latest thing that happened, politely. */
  const latest = events.at(-1)

  const square = 'grid aspect-square place-items-center rounded-[0.9rem] transition-colors hover:bg-elevated active:scale-95'
  const row = 'flex w-full items-center gap-3.5 rounded-[0.9rem] px-3 py-2.5 text-left font-semibold hover:bg-elevated'
  return (
    <div className="pointer-events-auto relative">
      <span className="sr-only" role="status" aria-live="polite">{latest ? describe(latest, youId) : ''}</span>
      <div className="flex items-center rounded-full bg-bone p-1 text-press">
        {QUICK_EMOTES.slice(0, 4).map((emote, i) => <button key={emote.id} type="button" onClick={() => onEmote(emote.id)} title={`${emote.label}, or press ${i + 1}`} aria-label={emote.label} className="grid size-11 place-items-center rounded-full text-[1.45rem] transition-transform hover:-translate-y-1 active:scale-90 max-sm:hidden"><span aria-hidden>{emote.glyph}</span></button>)}
        <button ref={button} type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog" className={cn('flex min-h-11 items-center gap-1.5 rounded-full pl-3.5 pr-4 font-semibold', open ? 'bg-press text-bone' : 'hover:bg-press/10')}><Plus aria-hidden className={cn('size-5 transition-transform', open && 'rotate-45')} /> <span className="sm:hidden">Emotes</span><span className="max-sm:hidden">More</span></button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div ref={panel} role="dialog" aria-label="Emotes, things to throw, and toys" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.2 }} className="absolute bottom-[calc(100%+0.6rem)] left-0 w-[min(24rem,calc(100vw-2rem))] rounded-[1.25rem] border border-line bg-void p-3.5">
            <div role="tablist" aria-label="Kind" className="mb-3 flex gap-1.5">
              {([['emotes', 'Emotes'], ['throw', 'Throw'], ['toys', 'Toys']] as const).map(([key, label]) => <button key={key} role="tab" type="button" aria-selected={tab === key} aria-pressed={tab === key} onClick={() => { setTab(key); setItem(null) }} className="choice min-h-10">{label}</button>)}
            </div>

            {tab === 'emotes' && (
              <>
                <div className="grid grid-cols-5 gap-1">{EMOTES.map((emote, i) => <button key={emote.id} type="button" onClick={() => onEmote(emote.id)} title={emote.label} aria-label={`${emote.label}${i < 9 ? `, key ${i + 1}` : ''}`} className={cn(square, 'text-[2rem]')}><span aria-hidden>{emote.glyph}</span></button>)}</div>
                <p className="mt-2 px-1 text-mist max-sm:hidden">Keys 1 to 9 do the first nine.</p>
              </>
            )}

            {tab === 'throw' && (others.length === 0 ? <p className="px-1 py-3 text-mist">Nobody here to throw things at yet.</p> : item ? (
              <div>
                <p className="mb-1 px-1 text-mist">Throw the {throwById(item)?.label.toLowerCase()} at</p>
                {others.map((person) => <button key={person.id} type="button" onClick={() => { onThrow(person.id, item); setItem(null) }} className={row}><FaceOf id={person.id} className="size-10" />{person.name}</button>)}
                <button type="button" onClick={() => setItem(null)} className="link mt-2 px-1">Throw something else</button>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1">{THROWABLES.map((t) => <button key={t.id} type="button" onClick={() => throwItem(t.id)} title={t.label} aria-label={`Throw ${t.label.toLowerCase()}${others.length === 1 ? ` at ${others[0]!.name}` : ''}`} className={square}><ThrowArt def={t} size={34} /></button>)}</div>
            ))}

            {tab === 'toys' && (
              <div>
                {TOYS.map((toy) => toy.id === 'eightball' ? (
                  <form key={toy.id} onSubmit={(event) => { event.preventDefault(); onToy('eightball', { question }); setQuestion('') }} className="flex items-center gap-2.5 px-3 py-2">
                    <span aria-hidden className="text-[1.6rem]">{toy.glyph}</span>
                    <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} aria-label="Ask the magic 8-ball a yes or no question" placeholder="Ask the 8-ball" className="field min-h-11" />
                    <button type="submit" className="btn btn-small">Shake</button>
                  </form>
                ) : (
                  <button key={toy.id} type="button" onClick={() => onToy(toy.id, toy.id === 'dice' ? { count: 2 } : {})} className={row}><span aria-hidden className="text-[1.6rem] leading-none">{toy.glyph}</span><span>{toy.label}<span className="block font-normal text-mist">{toy.hint}</span></span></button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
