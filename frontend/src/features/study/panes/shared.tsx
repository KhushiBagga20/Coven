import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'

import { CovenLoader } from '@/components/mobius/Mobius'
import { Spinner as Loop } from '@/components/mobius/Spinner'

import type * as studyApi from '@/features/study/api'
import { cn } from '@/lib/utils'

/** What every pane is handed. */
export type PaneProps = {
  roomId: string
  subject: studyApi.Subject | null
  caps: studyApi.Capabilities | null
  /** Why `caps` is null, when the reason was the connection rather than a
      pending request. Never a claim about how the server is configured. */
  capsProblem?: string | null
  announce: (kind: string, subjectId?: string | null) => void
  selfId: string | undefined
  /** Jump to another pane — the home dashboard is mostly made of these. */
  go: (tab: string, topic?: string) => void
  /** A topic handed over by whatever sent you here, to prefill the box. */
  seed?: string | null
}

/**
 * One page of Study: what it is, what's in it, and one button to add to it.
 *
 * What you've already got comes first. The form for making more is behind the
 * button, except when there's nothing yet or you were sent here to make
 * something, and it puts itself away once there's something new in the list.
 */
export function PaneShell({ title, description, aside, make, children }: {
  title: string
  description?: string
  aside?: React.ReactNode
  make?: {
    /** What the button says. */
    label: string
    form: React.ReactNode
    /** How many there are already; null while that's still loading. */
    count: number | null
    /** A topic you were sent here with. */
    seed?: string | null
  }
  children: React.ReactNode
}) {
  const [asked, setAsked] = useState(!!make?.seed)
  const count = make?.count ?? null
  const before = useRef(count)
  useEffect(() => {
    if (before.current !== null && count !== null && count > before.current) setAsked(false)
    before.current = count
  }, [count])
  useEffect(() => { if (make?.seed) setAsked(true) }, [make?.seed])
  const making = !!make && (asked || count === 0)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-start justify-between gap-x-6 gap-y-3 pb-5 max-sm:flex-wrap">
        <div className="min-w-0">
          <h2 className="title title-l">{title}</h2>
          {description && <p className="mt-2 max-w-[60ch] text-mist">{description}</p>}
        </div>
        {aside}
        {make && count !== 0 && <button type="button" onClick={() => setAsked((on) => !on)} aria-expanded={making} className={cn('btn shrink-0', !making && 'study-main')}>{making ? 'Never mind' : <><Plus aria-hidden className="size-5" /> {make.label}</>}</button>}
      </div>
      {/* Lenis owns the wheel for the whole document, so a nested scroller has to opt out or it never scrolls. */}
      <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto pb-10">
        {make && <div hidden={!making}>{make.form}</div>}
        {children}
      </div>
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return <CovenLoader line={label} className="py-12" />
}

export function Blank({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="py-10">
      <p className="title title-m">{title}</p>
      <p className="mt-2 max-w-[54ch] text-mist">{body}</p>
      {action && <div className="mt-5 flex">{action}</div>}
    </div>
  )
}

export function Problem({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-[0.9rem] bg-[var(--study-bad-soft)] px-4 py-3 text-[0.95rem] text-[var(--study-bad)]"
    >
      {message}
    </p>
  )
}

/**
 * Says where something came from.
 *
 * Not decoration. A set of questions written from a model's general knowledge
 * is a perfectly good set of questions, but it is not the same thing as one
 * drawn from the room's own documents — and a page that lets those look
 * identical is teaching somebody a syllabus that might not be theirs.
 */
export function GroundedBadge({ grounded, sources }: { grounded: boolean; sources: string[] }) {
  return (
    <span
      title={grounded ? `From ${sources.join(', ')}` : 'Written from general knowledge'}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.95rem]',
        grounded
          ? 'border-[var(--study-line)] bg-[var(--study-card)]'
          : 'border-[var(--study-line)] bg-transparent text-[var(--study-faint)]',
      )}
    >
      {grounded ? (
        <>
          <span className="size-1.5 rounded-full bg-[var(--study-accent)]" />
          <span className="max-w-[10rem] truncate">
            {sources.length === 1 ? sources[0] : `${sources.length} documents`}
          </span>
        </>
      ) : (
        'General knowledge'
      )}
    </span>
  )
}

/** The button every generator sits behind, with the no-key case handled once. */
export function GenerateButton({
  busy,
  disabled,
  label,
  reason,
  onClick,
}: {
  busy: boolean
  disabled: boolean
  label: string
  reason?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      title={disabled ? reason : undefined}
      className="study-btn study-btn-primary h-10 px-4"
    >
      {busy && <Loop aria-hidden className="size-5" />}
      {busy ? 'Writing' : label}
    </button>
  )
}

export function bytes(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
