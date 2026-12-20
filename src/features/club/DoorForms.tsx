import { useState, type FormEvent } from 'react'

import { SpaceArt, SPACE_KINDS, spaceLook } from '@/components/coven/SpaceArt'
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
        <span className="mb-2 block font-semibold">Got a code?</span>
        <span className="flex gap-2">
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="lake-house-1taf" spellCheck={false} autoComplete="off" aria-invalid={!!error} className="field min-w-0 flex-1 font-mono" />
          <button type="submit" disabled={busy || !code.trim()} className="piece piece-ink shrink-0 rounded-[1.1rem] px-5 font-semibold disabled:opacity-50">
            {busy ? <MobiusMark label="Joining" /> : 'Join'}
          </button>
        </span>
      </label>
      {error && <p role="alert" className="mt-2 text-[0.92rem] font-medium text-rose-deep">{error}</p>}
    </form>
  )
}

/** Start a space. Choosing a kind chooses its picture, which you see change. */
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
    <form onSubmit={submit} className="flex flex-col gap-7">
      <label className="block">
        <span className="mb-2 block font-semibold">What is it called?</span>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="The Midnight Table" maxLength={48} required autoFocus className="field !text-[1.15rem]" />
      </label>

      <fieldset>
        <legend className="mb-2.5 font-semibold">What kind of space?</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {SPACE_KINDS.map((kind) => {
            const look = spaceLook(kind.value, kind.value)
            const on = type === kind.value
            return (
              <label key={kind.value} className={cn('tile cursor-pointer !rounded-[1.3rem] transition-transform has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-ink', on ? '-translate-y-1 shadow-[0_0.35rem_0_0_var(--color-ink)]' : 'opacity-80 hover:opacity-100')} style={{ background: look.ground, color: look.type }}>
                <input type="radio" name="kind" value={kind.value} checked={on} onChange={() => setType(kind.value)} className="sr-only" />
                <span className="block aspect-[1.15]">
                  <SpaceArt type={kind.value} id={kind.value} className="size-full" />
                </span>
                <span className={cn('block px-3 py-2 text-[0.9rem] font-semibold', on ? 'bg-ink text-chalk' : 'bg-paper text-ink')}>{kind.label}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 font-semibold">Who can walk in?</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {VISIBILITY_OPTIONS.map((option) => {
            const on = visibility === option.value
            return (
              <label key={option.value} className={cn('flex cursor-pointer items-start gap-3 rounded-[1.3rem] p-4 transition-colors has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-ink', on ? 'bg-ink text-chalk' : 'bg-cream hover:bg-cream-deep')}>
                <input type="radio" name="visibility" value={option.value} checked={on} onChange={() => setVisibility(option.value)} className="sr-only" />
                <option.icon aria-hidden className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block font-semibold">{option.label}</span>
                  <span className={cn('mt-0.5 block text-[0.88rem] leading-snug', on ? 'text-mist' : 'text-ink-soft')}>{option.hint}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {error && <p role="alert" className="font-medium text-rose-deep">{error}</p>}
      <button type="submit" disabled={busy || !name.trim()} className="piece piece-butter flex min-h-14 items-center justify-center gap-3 rounded-[1.4rem] px-8 text-[1.1rem] font-semibold disabled:opacity-50">
        {busy && <MobiusMark />}
        {busy ? 'Building it…' : 'Open the door'}
      </button>
    </form>
  )
}
