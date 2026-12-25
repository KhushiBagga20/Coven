import { FaceOf } from '@/features/people/Face'
import { useEffect, useState } from 'react'
import { SmilePlus } from 'lucide-react'
import { Popover } from 'radix-ui'

import { EMOTES, QUICK_EMOTES, THROWABLES, TOYS, throwById } from '@/features/fun/catalog'
import { describe } from '@/features/fun/describe'
import { ThrowArt } from '@/features/fun/ThrowArt'
import type { FunEvent } from '@/features/fun/useFun'
import { cn } from '@/lib/utils'

type Person = { id: string; name: string }
type Tab = 'emotes' | 'throw' | 'toys'

/**
 * Reacting across the table: emotes, things to throw, and toys, behind one
 * button on your own card. The first nine emotes are also on the number keys.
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

  const square = 'grid aspect-square place-items-center rounded-[0.75rem] transition-[background-color,scale] duration-300 ease-(--spring) hover:scale-115 hover:bg-elevated active:scale-90'
  const row = 'flex w-full items-center gap-3.5 rounded-[0.9rem] px-3 py-2.5 text-left font-semibold hover:bg-elevated'
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <span className="sr-only" role="status" aria-live="polite">{latest ? describe(latest, youId) : ''}</span>
      <Popover.Trigger className={cn('btn btn-small rounded-full', open && 'btn-ink')}><SmilePlus aria-hidden className="size-5" /> React</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" sideOffset={10} collisionPadding={12} aria-label="Emotes, things to throw, and toys" className="arrive z-[180] w-[min(24rem,calc(100vw-1.5rem))] rounded-[1.1rem] bg-deep p-3.5 shadow-[0_1.5rem_3rem_-1rem_#000,0_0_0_1px_var(--color-line)]">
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
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
