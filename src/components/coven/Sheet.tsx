import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'

import { cn } from '@/lib/utils'

/** A page laid over the page. `side` slides in from the right, for settings. */
export function Sheet({ open, onClose, title, lead, side = false, children }: { open: boolean; onClose: () => void; title: string; lead?: string; side?: boolean; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[170] bg-black/75" />
        <Dialog.Content
          data-lenis-prevent
          {...(lead ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'arrive fixed z-[171] overflow-y-auto bg-deep p-6 outline-none sm:p-8 [--color-elevated:#294e44]',
            side ? 'inset-y-0 right-0 w-full max-w-lg' : 'inset-x-0 bottom-0 mx-auto max-h-[92svh] w-full max-w-3xl rounded-t-[1.5rem] sm:inset-y-6 sm:bottom-auto sm:h-fit sm:rounded-[1.5rem]',
          )}
        >
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="title title-l">{title}</Dialog.Title>
              {lead && <Dialog.Description className="mt-2 max-w-prose text-mist">{lead}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Close" className="btn btn-icon btn-quiet -mr-2 -mt-1">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
