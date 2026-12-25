import { Spinner } from '@/components/mobius/Spinner'
import { useState } from 'react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { Sheet } from '@/components/coven/Sheet'
import { menuBox, menuItem } from '@/features/dock/Dock'
import * as studyApi from '@/features/study/api'
import { cn } from '@/lib/utils'

/**
 * Which subject the page is about.
 *
 * It is the page's title as well as its switch, because it governs everything
 * underneath.
 */
export function SubjectBar({
  roomId,
  subjects,
  activeId,
  onPick,
  onChanged,
  adding,
  setAdding,
}: {
  roomId: string
  subjects: studyApi.Subject[] | null
  activeId: string | null
  onPick: (id: string) => void
  onChanged: () => void
  /** Held above, because an empty page has a button for it too. */
  adding: boolean
  setAdding: (adding: boolean) => void
}) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || busy) return

    setBusy(true)
    setError(null)
    try {
      await studyApi.createSubject(roomId, { name: name.trim(), code: code.trim() || undefined })
      setName('')
      setCode('')
      setAdding(false)
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That did not work.')
    } finally {
      setBusy(false)
    }
  }

  const active = subjects?.find((subject) => subject.id === activeId) ?? null
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild disabled={subjects === null}>
          <button type="button" className="flex min-w-0 items-center gap-2 rounded-lg text-left" onClick={(event) => { if (subjects?.length === 0) { event.preventDefault(); setAdding(true) } }}>
            <span className="title line-clamp-2 pb-1 leading-[1.05] text-[1.6rem] max-sm:text-[1.15rem]">{subjects === null ? 'One moment' : (active?.name ?? (subjects.length ? 'Pick a subject' : 'Add a subject'))}</span>
            <ChevronDown aria-hidden className="size-6 shrink-0" />
            <span className="sr-only">Change subject</span>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={8} className={menuBox}>
            {subjects?.map((subject) => (
              <DropdownMenu.Item key={subject.id} onSelect={() => onPick(subject.id)} className={menuItem}>
                <Check aria-hidden className={cn('size-5 shrink-0', subject.id !== activeId && 'opacity-0')} />
                <span className="min-w-0"><span className="block max-w-72 truncate">{subject.name}</span>{subject.code && <span className="block font-normal opacity-75">{subject.code}</span>}</span>
              </DropdownMenu.Item>
            ))}
            {!!subjects?.length && <DropdownMenu.Separator className="hair my-1.5" />}
            <DropdownMenu.Item onSelect={() => setAdding(true)} className={menuItem}><Plus aria-hidden className="size-5" /> Add a subject</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Sheet open={adding} onClose={() => { setAdding(false); setError(null) }} title="Add a subject" lead="It belongs to the space, so everyone here can study it.">
        <form onSubmit={submit} className="space-y-4">
          <label className="block"><span className="mb-1.5 block font-semibold">What it’s called</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Data Structures" maxLength={120} className="field" /></label>
          <label className="block"><span className="mb-1.5 block font-semibold">Course code, if it has one</span><input value={code} onChange={(event) => setCode(event.target.value)} maxLength={40} className="field" /></label>
          {error && <p role="alert" className="font-medium text-signal-bright">{error}</p>}
          <button type="submit" disabled={busy || !name.trim()} className="btn btn-main w-full">{busy && <Spinner aria-hidden className="size-5" />}Add it</button>
        </form>
      </Sheet>
    </>
  )
}
