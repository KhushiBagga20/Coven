import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Crown, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { Room, RoomChanges, RoomVisibility } from '@/features/rooms/api'
import { SPACE_KINDS, spaceLook } from '@/components/coven/SpaceArt'
import { Portrait } from '@/features/avatar/Portrait'
import { avatarFor } from '@/features/avatar/codec'
import { inviteLink } from '@/lib/routes'
import { VISIBILITY_OPTIONS } from '@/features/rooms/visibility'
import { cn } from '@/lib/utils'

/**
 * The room's own settings — its name, its kind, who can get in, and its code.
 *
 * Only the person who made the room can change them; everyone else sees the
 * same page read-only, with who to ask. Rendered inside the hub drawer, which
 * already carries the title and the glass, so this is just the content.
 */
export function RoomSettings({
  room,
  selfId,
  onSave,
}: {
  room: Room
  selfId: string | undefined
  onSave: (changes: RoomChanges) => Promise<Room>
}) {
  const owner = room.ownerId === selfId
  const ownerName = room.members.find((member) => member.id === room.ownerId)?.name ?? 'the owner'

  const [name, setName] = useState(room.name)
  const [type, setType] = useState(room.type)
  const [visibility, setVisibility] = useState<RoomVisibility>(room.visibility)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmCode, setConfirmCode] = useState(false)
  const [copied, setCopied] = useState(false)

  /* Someone else's save landed while this was open: show it. */
  useEffect(() => {
    setName(room.name)
    setType(room.type)
    setVisibility(room.visibility)
  }, [room.name, room.type, room.visibility])

  const dirty = name.trim() !== room.name || type !== room.type || visibility !== room.visibility

  async function save(changes: RoomChanges) {
    setBusy(true)
    setError(null)
    try {
      await onSave(changes)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 1800)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save that')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!owner || busy || !dirty || !name.trim()) return
    void save({ name: name.trim(), type, visibility })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink(room.slug))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* Clipboard blocked — the code is on screen to copy by hand. */
    }
  }

  return (
    <form onSubmit={submit} className="space-y-7">
      {!owner && (
        <p className="flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-[0.95rem]">
          <Crown aria-hidden className="size-4 shrink-0 text-cobalt" />
          Only {ownerName} can change these.
        </p>
      )}

      <label className="block">
        <span className="text-[1.05rem] font-semibold">Name</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={48}
          disabled={!owner}
          className="field mt-2 disabled:opacity-70"
        />
      </label>

      <fieldset disabled={!owner}>
        <legend className="text-[1.05rem] font-semibold">Kind of space</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {SPACE_KINDS.map((option) => {
            const art = spaceLook(option.value, option.value)
            const selected = type === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setType(option.value)}
                aria-pressed={selected}
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3.5 py-2 text-[0.92rem] font-medium transition-all duration-300 disabled:cursor-default',
                  selected ? 'border-ink bg-ink text-chalk' : 'border-transparent bg-cream text-ink enabled:hover:bg-cream-deep',
                  !owner && !selected && 'opacity-50',
                )}
              >
                <span className="size-3 rounded-full" style={{ background: art.ground }} />
                {option.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset disabled={!owner}>
        <legend className="text-[1.05rem] font-semibold">Who can join</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {VISIBILITY_OPTIONS.map((option) => {
            const selected = visibility === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setVisibility(option.value)}
                aria-pressed={selected}
                className={cn(
                  'flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-all duration-300 disabled:cursor-default',
                  selected ? 'border-ink bg-ink text-chalk' : 'border-transparent bg-cream enabled:hover:bg-cream-deep',
                  !owner && !selected && 'opacity-50',
                )}
              >
                <option.icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', selected ? 'text-butter' : 'text-ink')} />
                <span className="min-w-0">
                  <span className={'block font-semibold'}>{option.label}</span>
                  <span className="mt-0.5 block text-[0.85rem] leading-snug opacity-80">{option.hint}</span>
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      {owner && (
        <div className="flex items-center gap-3">
          <Button type="submit" size="lg" disabled={busy || !dirty || !name.trim()}>
            {busy ? 'Saving…' : saved ? 'Saved' : 'Save changes'}
          </Button>
          {saved && <Check aria-hidden className="size-5 text-teal-deep" />}
        </div>
      )}

      {/* The way in. */}
      <section className="rounded-2xl bg-cream p-4">
        <p className="text-[1.05rem] font-semibold">Invite</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 truncate font-mono text-[1.05rem]">{room.slug}</code>
          <button
            type="button"
            onClick={() => void copy()}
            className="piece piece-butter flex min-h-11 items-center gap-2 rounded-2xl px-4 text-[0.92rem] font-semibold"
          >
            {copied ? <Check aria-hidden className="size-4 text-teal-deep" /> : <Copy aria-hidden className="size-4" />}
            {copied ? 'Link copied' : 'Copy invite link'}
          </button>
        </div>
        {owner &&
          (confirmCode ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-rose px-3.5 py-3 text-[0.92rem]">
              <span className="flex-1">The current code and every link already sent will stop working.</span>
              <button type="button" onClick={() => setConfirmCode(false)} className="rounded-full min-h-10 px-3 font-semibold hover:underline">
                Keep it
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await save({ newCode: true })
                  setConfirmCode(false)
                }}
                className="min-h-10 rounded-full bg-ink px-4 font-semibold text-chalk disabled:opacity-50"
              >
                New code
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmCode(true)} className="mt-3 flex items-center gap-1.5 min-h-10 text-[0.92rem] font-medium text-ink-soft hover:text-ink">
              <RefreshCw aria-hidden className="size-3.5" /> Get a new code
            </button>
          ))}
      </section>

      {/* Who's in it. */}
      <section>
        <p className="text-[1.05rem] font-semibold">
          {room.members.length === 1 ? '1 member' : `${room.members.length} members`}
        </p>
        <ul className="mt-3 space-y-1.5">
          {room.members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
              <Portrait avatar={avatarFor(member.id, member.avatar)} live={room.online.includes(member.id)} className="size-11" />
              <span className="min-w-0 flex-1 truncate font-medium">
                {member.name}
                {member.id === selfId && <span className="text-ink-soft"> (you)</span>}
              </span>
              {member.id === room.ownerId && <Crown aria-label="Owner" className="size-4 text-cobalt" />}
              <span className="text-[0.88rem] text-ink-soft">{room.online.includes(member.id) ? 'Here now' : 'Away'}</span>
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <p role="alert" className="text-[0.85rem] font-medium text-rose-deep">
          {error}
        </p>
      )}
    </form>
  )
}
