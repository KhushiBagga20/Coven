import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'

/**
 * A sheet of paper laid on the table. For the few things worth stopping for.
 * Radix holds focus inside it and gives it back afterwards.
 */
export function Sheet({ open, onClose, title, lead, children }: { open: boolean; onClose: () => void; title: string; lead?: string; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[170] bg-ink/60 data-[state=open]:animate-[study-fade-in_200ms_both] data-[state=open]:opacity-0" />
        <Dialog.Content
          data-lenis-prevent
          {...(lead ? {} : { 'aria-describedby': undefined })}
          className="day deal fixed inset-x-0 bottom-0 z-[171] mx-auto max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-t-[2.25rem] bg-paper p-6 outline-none sm:inset-y-6 sm:bottom-auto sm:h-fit sm:rounded-[2.25rem] sm:p-9"
        >
          <div className="mb-7 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-poster text-[clamp(2rem,5vw,3rem)]">{title}</Dialog.Title>
              {lead && <Dialog.Description className="mt-2.5 max-w-prose text-[1rem] text-ink-soft">{lead}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Close" className="piece piece-cream grid size-12 shrink-0 place-items-center rounded-full">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
