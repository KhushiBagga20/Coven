import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, X } from 'lucide-react'

import { EMOTES, QUICK_EMOTES, THROWABLES, TOYS, throwById } from '@/features/fun/catalog'
import { ThrowArt } from '@/features/fun/ThrowArt'
import { FaceOf } from '@/features/people/Face'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

type Person = { id: string; name: string }
type Tab = 'emotes' | 'throw' | 'toys'

/** Rem of the table's height it needs, so everyone steps back rather than being covered. */
export const TRAY_REM = 8.6

/** 1 to 9 send the first nine emotes, while the table is on top and you aren't typing. Modifier keys pass through. */
export function useEmoteKeys(enabled: boolean, onEmote: (id: string) => void) {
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
}

/**
 * Reacting across the table: emotes, things to throw, and toys.
 *
 * One strip along the bottom, under everybody's feet. It used to open over the
 * very people it was for. With something in hand, press whoever should get it,
 * on the board or here.
 */
export function FunTray({ others, holding, onHold, onEmote, onThrow, onToy, onClose }: {
  /** Everyone here except you. */
  others: Person[]
  /** What you've picked up to throw. */
  holding: string | null
  onHold: (item: string | null) => void
  onEmote: (id: string) => void
  onThrow: (to: string, item: string) => void
  onToy: (toy: string, extra?: Record<string, unknown>) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<Tab>('emotes')
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const ask = useRef<HTMLInputElement>(null)
  useEffect(() => { if (asking) ask.current?.focus() }, [asking])
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const square = 'grid size-12 shrink-0 place-items-center rounded-[0.75rem] transition-[background-color,scale] duration-300 ease-(--spring) hover:scale-115 hover:bg-elevated active:scale-90'
  const chip = 'btn shrink-0 gap-2 px-3.5'
  return (
    <motion.section
      aria-label="Emotes, things to throw, and toys"
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40, transition: { duration: 0.16 } }}
      transition={SPRING.card}
      className="pointer-events-auto w-full max-w-[52rem] select-none rounded-[1.1rem] bg-deep p-2 text-left shadow-[0_1.2rem_2.5rem_-0.8rem_#000,0_0_0_1px_var(--color-line)]"
    >
      <div className="flex items-center gap-1.5">
        <div role="tablist" aria-label="Kind" className="flex gap-1.5">
          {([['emotes', 'Emotes'], ['throw', 'Throw'], ['toys', 'Toys']] as const).map(([key, label]) => <button key={key} role="tab" type="button" aria-selected={tab === key} aria-pressed={tab === key} onClick={() => { setTab(key); onHold(null); setAsking(false) }} className="choice min-h-9 px-3">{label}</button>)}
        </div>
        <p className="ml-2 truncate text-mist max-sm:hidden">{tab === 'emotes' ? 'Keys 1 to 9 do the first nine' : tab === 'throw' && holding ? 'Now press whoever should get it' : tab === 'toys' ? (asking ? 'Ask the 8-ball a yes or no question' : 'Everyone sees what you get') : ''}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="btn btn-icon btn-quiet ml-auto size-9 min-h-9"><X aria-hidden className="size-5" /></button>
      </div>
      <div className="mt-1.5 flex h-13 items-center gap-1 overflow-x-auto [scrollbar-width:none]" data-lenis-prevent>
        {tab === 'emotes' && EMOTES.map((emote, i) => <button key={emote.id} type="button" onClick={() => onEmote(emote.id)} title={emote.label} aria-label={`${emote.label}${i < 9 ? `, key ${i + 1}` : ''}`} className={cn(square, 'text-[1.85rem] sm:flex-1')}><span aria-hidden>{emote.glyph}</span></button>)}

        {tab === 'throw' && (others.length === 0 ? <p className="px-2 text-mist">Nobody here to throw things at yet.</p> : holding ? (
          <>
            <span className={cn(square, 'pointer-events-none')}><ThrowArt def={throwById(holding)!} size={34} /></span>
            {others.map((person) => <button key={person.id} type="button" onClick={() => onThrow(person.id, holding)} className={chip}><FaceOf id={person.id} className="size-8" />{person.name}</button>)}
            <button type="button" onClick={() => onHold(null)} className="btn btn-quiet shrink-0">Put it down</button>
          </>
        ) : THROWABLES.map((t) => <button key={t.id} type="button" onClick={() => (others.length === 1 ? onThrow(others[0]!.id, t.id) : onHold(t.id))} title={t.label} aria-label={`Throw ${t.label.toLowerCase()}${others.length === 1 ? ` at ${others[0]!.name}` : ''}`} className={cn(square, 'sm:flex-1')}><ThrowArt def={t} size={34} /></button>))}

        {tab === 'toys' && (asking ? (
          <form onSubmit={(event) => { event.preventDefault(); onToy('eightball', { question }); setQuestion('') }} className="flex min-w-0 flex-1 items-center gap-1.5">
            <button type="button" onClick={() => setAsking(false)} aria-label="Back to the toys" className="btn btn-icon btn-quiet"><ArrowLeft aria-hidden className="size-5" /></button>
            <input ref={ask} value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={140} aria-label="Ask the magic 8-ball a yes or no question" placeholder="Will I…?" className="field min-h-11 min-w-0 flex-1" />
            <button type="submit" className="btn btn-main shrink-0">Shake it</button>
          </form>
        ) : TOYS.map((toy) => (
          <button key={toy.id} type="button" title={toy.hint} aria-label={toy.hint} onClick={() => (toy.id === 'eightball' ? setAsking(true) : onToy(toy.id, toy.id === 'dice' ? { count: 2 } : {}))} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-center rounded-[0.75rem] font-semibold transition-colors hover:bg-elevated sm:flex-row sm:gap-2.5 sm:bg-elevated sm:hover:bg-line">
            <span aria-hidden className="text-[1.6rem] leading-none transition-[scale,rotate] duration-300 ease-(--spring) group-hover:-rotate-12 group-hover:scale-120 group-active:scale-90">{toy.glyph}</span>
            <span className="text-[0.9rem] leading-tight sm:text-[1.05rem]">{toy.label}</span>
          </button>
        )))}
      </div>
    </motion.section>
  )
}
