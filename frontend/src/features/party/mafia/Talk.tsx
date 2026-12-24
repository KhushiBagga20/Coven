import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Mic, Send } from 'lucide-react'

import type { Character } from '@/lib/characters'
import { cn } from '@/lib/utils'
import { Portrait } from './Seat'

export type Line = { by: string; text: string; at: number; kind?: 'say' | 'heard' | 'bot' }
export type Channel = {
  id: 'table' | 'family' | 'ghosts'
  name: string
  lines: Line[]
  /** What it says before anybody has. */
  empty: string
  placeholder: string
  onSend: ((text: string) => Promise<{ ok?: boolean; error?: string }>) | null
  draft: string
  setDraft: (update: (current: string) => string) => void
  /** Whoever is about to say something. */
  thinking?: string[]
  foot?: ReactNode
}

/**
 * Everything being said, in one panel: the table's talk, and beside it the
 * Family's or the ghosts' own channel for whoever has one.
 */
export function Talk({ channels, who, selfId, input, className }: {
  channels: Channel[]
  who: (id: string) => { name: string; character?: Character }
  selfId?: string
  input?: RefObject<HTMLInputElement | null>
  className?: string
}) {
  const [open, setOpen] = useState<Channel['id'] | null>(null)
  const channel = channels.find((c) => c.id === open) ?? channels[0]
  const [seen, setSeen] = useState<Record<string, number>>({})
  const count = channel?.lines.length ?? 0
  const id = channel?.id
  const list = useRef<HTMLDivElement>(null)
  const thinking = channel?.thinking ?? []
  useEffect(() => {
    if (id) setSeen((all) => (all[id] === count ? all : { ...all, [id]: count }))
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [id, count, thinking.length])
  const [sending, setSending] = useState(false)
  if (!channel) return null
  const { draft, setDraft, onSend } = channel

  return (
    <section aria-label={channel.name} className={cn('panel flex min-h-0 flex-col p-3 sm:p-4', className)}>
      {channels.length > 1 ? (
        <div role="tablist" aria-label="Who you're talking to" className="flex shrink-0 gap-1.5">
          {channels.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === channel.id} aria-pressed={c.id === channel.id} onClick={() => setOpen(c.id)} className="choice relative">
              {c.name}
              {c.id !== channel.id && c.lines.length > (seen[c.id] ?? 0) && <span aria-label="New" className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-deep bg-candle" />}
            </button>
          ))}
        </div>
      ) : <h3 className="title title-s shrink-0 px-1 pt-0.5">{channel.name}</h3>}

      <div ref={list} data-lenis-prevent className="mt-3 min-h-0 flex-1 overflow-y-auto px-1">
        {channel.lines.length === 0 && thinking.length === 0 && <p className="max-w-[34ch] text-mist">{channel.empty}</p>}
        <ol>
          {channel.lines.map((line, i) => {
            const again = channel.lines[i - 1]?.by === line.by
            const person = who(line.by)
            return (
              <li key={`${line.by}-${line.at}`} className={cn('flex gap-2.5', again ? 'pt-1' : 'pt-3 first:pt-0')}>
                <span className="w-8 shrink-0">{!again && <Portrait {...person} className="size-8 rounded-[0.55rem]" />}</span>
                <span className="min-w-0 flex-1">
                  {!again && <span className="block text-[0.95rem] font-semibold leading-tight text-mist">{line.by === selfId ? 'You' : person.name}</span>}
                  <span className="block leading-snug [overflow-wrap:anywhere]">{line.text}</span>
                </span>
              </li>
            )
          })}
        </ol>
        {thinking.length > 0 && <p className="pt-3 text-dusk">{thinking.length > 2 ? 'A few people are' : `${thinking.map((t) => who(t).name).join(' and ')} ${thinking.length === 1 ? 'is' : 'are'}`} about to speak…</p>}
      </div>

      {onSend && (
        <form
          className="mt-3 flex shrink-0 gap-2"
          onSubmit={async (event) => {
            event.preventDefault()
            if (!draft.trim() || sending) return
            setSending(true)
            try {
              const reply = await onSend(draft.trim())
              if (reply.ok) setDraft((current) => (current === draft ? '' : current))
            } finally { setSending(false) }
          }}
        >
          <input ref={input} value={draft} onChange={(event) => setDraft(() => event.target.value)} maxLength={240} placeholder={channel.placeholder} aria-label={channel.placeholder} className="field min-w-0 flex-1" />
          <button type="submit" disabled={sending || !draft.trim()} aria-label="Send" className="btn btn-icon btn-ink"><Send aria-hidden className="size-4.5" /></button>
        </form>
      )}
      {channel.foot && <div className="mt-2.5 shrink-0">{channel.foot}</div>}
    </section>
  )
}

/** Talking out loud to the AI players, and whether it's getting through. */
export function SpeakAloud({ on, toggle, listening, denied, muted }: { on: boolean; toggle: () => void; listening: boolean; denied: boolean; muted: boolean }) {
  const note = !on ? null : denied ? 'Your browser is blocking the microphone.' : muted ? 'You’re muted on the call.' : listening ? 'Listening. Just talk.' : 'Listening starts when people can talk.'
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} aria-pressed={on} className="choice gap-2"><Mic aria-hidden className="size-4" />Speak instead</button>
      {note && <p className="min-w-0 flex-1 text-[0.95rem] leading-snug text-mist">{note}</p>}
    </div>
  )
}
