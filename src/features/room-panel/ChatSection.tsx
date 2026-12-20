import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, X } from 'lucide-react'

import { FaceOf } from '@/features/avatar/known'
import type { ChatMessage } from '@/features/room-panel/useChat'
import { cn } from '@/lib/utils'

function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/** Consecutive messages from one person read as one turn, not five cards. */
function startsGroup(message: ChatMessage, previous: ChatMessage | undefined) {
  if (!previous || previous.author.id !== message.author.id) return true
  const gap = new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime()
  return gap > 4 * 60 * 1000
}

export function ChatSection({
  messages,
  typing,
  selfId,
  onSend,
  onType,
  onDelete,
  onClear,
  owner = false,
}: {
  messages: ChatMessage[]
  typing: string[]
  selfId: string | undefined
  onSend: (body: string) => void
  onType: () => void
  /** Resolves to an error to show, or null. */
  onDelete?: (id: string) => Promise<string | null>
  onClear?: () => Promise<string | null>
  /** The room's owner can delete any message and clear the chat. */
  owner?: boolean
}) {
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  /* Clearing everyone's chat takes two taps: the first arms it for a few seconds. */
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 4_000)
    return () => window.clearTimeout(timer)
  }, [armed])
  useEffect(() => {
    if (!problem) return
    const timer = window.setTimeout(() => setProblem(null), 4_000)
    return () => window.clearTimeout(timer)
  }, [problem])
  const scroller = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)

  /*
   * Follow new messages only when already at the bottom. Yanking someone back
   * down while they are reading history is the classic chat annoyance.
   */
  useEffect(() => {
    if (pinned.current && scroller.current) {
      scroller.current.scrollTop = scroller.current.scrollHeight
    }
  }, [messages, typing])

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    onSend(text)
    setDraft('')
    pinned.current = true
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        data-lenis-prevent
        onScroll={(event) => {
          const el = event.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
        }}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4"
      >
        {messages.length === 0 ? <p className="text-mist">Nobody’s said anything yet.</p> : (
          <ul>
            {messages.map((message, index) => {
              const mine = message.author.id === selfId
              const fresh = startsGroup(message, messages[index - 1])
              return (
                <li key={message.id} className={cn('group relative pl-13', fresh && index > 0 && 'mt-4')}>
                  {fresh && (
                    <p className="flex items-baseline gap-2">
                      <FaceOf id={message.author.id} className="absolute left-0 top-0.5 size-10" />
                      <span className="truncate font-semibold">{mine ? 'You' : message.author.name}</span>
                      <time dateTime={message.createdAt} className="shrink-0 text-[0.9rem] text-dusk">{clockTime(message.createdAt)}</time>
                    </p>
                  )}
                  <p className="whitespace-pre-wrap pr-6 leading-snug [overflow-wrap:anywhere]">{message.body}</p>
                  {/* On hover or focus with a mouse; always there, faintly, on a touch screen. */}
                  {!!onDelete && (mine || owner) && <button type="button" aria-label={mine ? 'Delete your message' : `Delete ${message.author.name}’s message`} title="Delete" onClick={async () => setProblem(await onDelete(message.id))} className="absolute -right-2 bottom-0 grid size-7 place-items-center rounded-full text-mist opacity-0 hover:bg-elevated hover:text-chalk focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-50"><X aria-hidden className="size-4" /></button>}
                </li>
              )
            })}
          </ul>
        )}
        {owner && onClear && messages.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              if (!armed) return setArmed(true)
              setArmed(false)
              setProblem(await onClear())
            }}
            className={cn('link mt-6 text-[0.95rem]', armed ? 'text-signal-bright' : 'text-dusk')}
          >
            {armed ? 'Press again to clear it for everyone' : 'Clear the chat'}
          </button>
        )}
      </div>

      <p role="status" className="min-h-7 shrink-0 truncate px-5 text-[0.95rem] text-mist">{typing.length === 1 ? `${typing[0]} is typing` : typing.length > 1 ? `${typing.length} people are typing` : ''}</p>
      {problem && <p role="alert" className="shrink-0 px-5 pb-2 font-medium text-signal-bright">{problem}</p>}
      <form onSubmit={submit} className="flex shrink-0 gap-2 px-4 pb-4">
        <input value={draft} onChange={(event) => { setDraft(event.target.value); onType() }} aria-label="Say something" placeholder="Say something" maxLength={2000} className="field rounded-full px-5" />
        <button type="submit" disabled={draft.trim().length === 0} aria-label="Send" className="btn btn-blue btn-icon size-12"><ArrowUp aria-hidden className="size-5" /></button>
      </form>
    </div>
  )
}
