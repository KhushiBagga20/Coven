import { useState, type FormEvent } from 'react'

import { SPACE_KINDS } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { MobiusMark } from '@/components/mobius/Mobius'
import type { RoomVisibility } from '@/features/rooms/api'
import { VISIBILITY_OPTIONS } from '@/features/rooms/visibility'
import { cn } from '@/lib/utils'

const message = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback)

/** Join by the code somebody sent you. Holding the code is the permission. */
export function JoinForm({ onJoin, className }: { onJoin: (code: string) => Promise<unknown>; className?: string }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !code.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onJoin(code.trim())
    } catch (cause) {
      setError(message(cause, 'Could not join that space'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={className}>
      <label className="block">
        <span className="mb-2 block font-semibold">Have a code?</span>
        <span className="flex gap-2">
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="lake-house-1taf" spellCheck={false} autoComplete="off" aria-invalid={!!error} className="field min-w-0 flex-1" />
          <button type="submit" disabled={busy || !code.trim()} className="btn btn-ink shrink-0">{busy ? <MobiusMark label="Joining" /> : 'Join'}</button>
        </span>
      </label>
      {error && <p role="alert" className="mt-2 font-medium text-signal-bright">{error}</p>}
    </form>
  )
}

/** Start a space. Choosing a kind chooses its print, which changes as you do. */
export function CreateForm({ onCreate }: { onCreate: (input: { name: string; type: string; visibility: RoomVisibility }) => Promise<unknown> }) {
  const [name, setName] = useState('')
  const [type, setType] = useState('friends')
  const [visibility, setVisibility] = useState<RoomVisibility>('private')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onCreate({ name: name.trim(), type, visibility })
    } catch (cause) {
      setError(message(cause, 'Could not make the space'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-x-9 gap-y-7 sm:grid-cols-[14rem_1fr]">
      <Print name={`space-${type}-0`} className="hidden aspect-[4/5] self-start sm:block" eager />
      <div className="flex flex-col gap-7">
        <label className="block">
          <span className="mb-2 block font-semibold">Name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="The Midnight Table" maxLength={48} required autoFocus className="field" />
        </label>
        <fieldset>
          <legend className="mb-2.5 font-semibold">What kind of space?</legend>
          <div className="flex flex-wrap gap-2">
            {SPACE_KINDS.map((kind) => (
              <label key={kind.value} className="choice">
                <input type="radio" name="kind" value={kind.value} checked={type === kind.value} onChange={() => setType(kind.value)} className="sr-only" />
                {kind.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 font-semibold">Who can come in?</legend>
          {VISIBILITY_OPTIONS.map((option) => (
            <label key={option.value} className={cn('flex cursor-pointer items-start gap-3 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-signal', option.value === 'open' && 'hair')}>
              <input type="radio" name="visibility" value={option.value} checked={visibility === option.value} onChange={() => setVisibility(option.value)} className="mt-1 size-5 accent-ultra" />
              <span><span className="block font-semibold">{option.label}</span><span className="block text-mist">{option.hint}</span></span>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="font-medium text-signal-bright">{error}</p>}
        <button type="submit" disabled={busy || !name.trim()} className="btn btn-blue min-h-14 text-[1.1rem]">
          {busy && <MobiusMark />} {busy ? 'Making it' : 'Make this space'}
        </button>
      </div>
    </form>
  )
}
