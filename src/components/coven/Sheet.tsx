import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'

import { cn } from '@/lib/utils'

/** A page laid over the page. `side` slides in from the right, for settings. */
export function Sheet({ open, onClose, title, lead, side = false, children }: { open: boolean; onClose: () => void; title: string; lead?: string; side?: boolean; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[170] bg-press/55" />
        <Dialog.Content
          data-lenis-prevent
          {...(lead ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'arrive fixed z-[171] overflow-y-auto border-[1.5px] border-chalk bg-void p-6 outline-none sm:p-9',
            side ? 'inset-y-0 right-0 w-full max-w-lg border-y-0 border-r-0 max-sm:border-0' : 'inset-x-0 bottom-0 mx-auto max-h-[92svh] w-full max-w-3xl rounded-t-[1.25rem] sm:inset-y-6 sm:bottom-auto sm:h-fit sm:rounded-[1.25rem]',
          )}
        >
          <div className="mb-7 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="title title-l">{title}</Dialog.Title>
              {lead && <Dialog.Description className="mt-3 max-w-prose text-mist">{lead}</Dialog.Description>}
            </div>
            <Dialog.Close aria-label="Close" className="btn btn-icon">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
