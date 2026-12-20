import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Crown, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { Room, RoomChanges, RoomVisibility } from '@/features/rooms/api'
import { SPACE_KINDS } from '@/components/coven/kinds'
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
        <p className="flex items-center gap-2 border-b border-line pb-4">
          <Crown aria-hidden className="size-4 shrink-0 text-chalk" />
          Only {ownerName} can change these.
        </p>
      )}

      <label className="block">
        <span className="font-semibold">Name</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={48}
          disabled={!owner}
          className="field mt-2 disabled:opacity-70"
        />
      </label>

      <fieldset disabled={!owner}>
        <legend className="font-semibold">Kind of space</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {SPACE_KINDS.map((option) => (
            <button key={option.value} type="button" onClick={() => setType(option.value)} aria-pressed={type === option.value} className="choice disabled:cursor-default">{option.label}</button>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={!owner}>
        <legend className="font-semibold">Who can join</legend>
        {VISIBILITY_OPTIONS.map((option) => (
          <label key={option.value} className={cn('flex cursor-pointer items-start gap-3 py-3', option.value === 'open' && 'hair')}>
            <input type="radio" name="visibility" checked={visibility === option.value} onChange={() => setVisibility(option.value)} className="mt-1 size-5 accent-ultra" />
            <span><span className="block font-semibold">{option.label}</span><span className="block text-mist">{option.hint}</span></span>
          </label>
        ))}
      </fieldset>

      {owner && (
        <div className="flex items-center gap-3">
          <Button type="submit" size="md" disabled={busy || !dirty || !name.trim()}>
            {busy ? 'Saving…' : saved ? 'Saved' : 'Save changes'}
          </Button>
          {saved && <Check aria-hidden className="size-5 text-emerald-600" />}
        </div>
      )}

      {/* The way in. */}
      <section className="rule pt-6">
        <p className="font-semibold">Invite</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 truncate font-mono text-[1.05rem]">{room.slug}</code>
          <button
            type="button"
            onClick={() => void copy()}
            className="btn btn-small"
          >
            {copied ? <Check aria-hidden className="size-4 text-emerald-600" /> : <Copy aria-hidden className="size-4" />}
            {copied ? 'Link copied' : 'Copy invite link'}
          </button>
        </div>
        {owner &&
          (confirmCode ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-signal-bright px-3.5 py-3">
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
                className="btn btn-small btn-ink disabled:opacity-50"
              >
                New code
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmCode(true)} className="mt-3 flex items-center gap-1.5 min-h-10 text-[0.92rem] font-medium link">
              <RefreshCw aria-hidden className="size-3.5" /> Get a new code
            </button>
          ))}
      </section>

      {/* Who's in it. */}
      <section>
        <p className="font-semibold">
          {room.members.length === 1 ? '1 member' : `${room.members.length} members`}
        </p>
        <ul className="mt-3 space-y-1.5">
          {room.members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
              <Portrait avatar={avatarFor(member.id, member.avatar)} live={room.online.includes(member.id)} className="size-11" />
              <span className="min-w-0 flex-1 truncate font-medium">
                {member.name}
                {member.id === selfId && <span className="text-mist"> (you)</span>}
              </span>
              {member.id === room.ownerId && <Crown aria-label="Owner" className="size-4 text-chalk" />}
              <span className="text-[0.88rem] text-mist">{room.online.includes(member.id) ? 'Here now' : 'Away'}</span>
            </li>
          ))}
        </ul>
      </section>

      {error && (
        <p role="alert" className="text-[0.85rem] font-medium text-signal-bright">
          {error}
        </p>
      )}
    </form>
  )
}
