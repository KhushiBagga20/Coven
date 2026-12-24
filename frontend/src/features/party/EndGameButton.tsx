import { Spinner } from '@/components/mobius/Spinner'
import { useState } from 'react'
import { AlertDialog } from 'radix-ui'

/** Shared across every table, with keyboard/focus handling from Radix. */
export function EndGameButton({ label, allowed, connected, onEnd }: {
  label: string
  allowed: boolean
  connected: boolean
  onEnd: () => Promise<{ error?: string }>
}) {
  const [open, setOpen] = useState(false)
  const [ending, setEnding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function finish() {
    if (ending || !allowed || !connected) return
    setEnding(true)
    setError(null)
    try {
      const reply = await onEnd()
      if (reply.error) setError(reply.error)
      else setOpen(false)
    } catch {
      setError('Couldn’t end the game. Check your connection and try again.')
    } finally {
      setEnding(false)
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => { if (!ending) { setOpen(next); setError(null) } }}>
      <AlertDialog.Trigger asChild>
        <button type="button" disabled={!allowed || !connected} title={!allowed ? 'Only players can end the game' : !connected ? 'Waiting for connection' : 'End the game for everyone'} className="btn btn-small shrink-0" aria-label="End game"><span className="sm:hidden">End</span><span className="max-sm:hidden">End game</span></button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[200] bg-press/75" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[201] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[1.25rem] bg-deep p-7 shadow-[0_0_0_1px_var(--color-line)] text-chalk outline-none">
          <AlertDialog.Title className="title title-m">End {label}?</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 text-mist">It ends for everyone in the room.</AlertDialog.Description>
          {error && <p role="alert" className="mt-3 font-medium text-signal-bright">{error}</p>}
          <div className="mt-7 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild><button type="button" disabled={ending} className="btn">Keep playing</button></AlertDialog.Cancel>
            <button type="button" disabled={ending || !allowed || !connected} onClick={() => void finish()} className="btn btn-main">{ending && <Spinner aria-hidden className="size-4" />}{ending ? 'Ending' : 'End game'}</button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
