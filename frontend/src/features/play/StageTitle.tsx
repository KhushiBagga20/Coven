import type { ReactNode } from 'react'

import { Poster } from './Poster'

/** What a section says when you walk in. The same place, size and voice in all of them. */
export function StageTitle({ text, children, most = 7 }: { text: string; children?: ReactNode; most?: number }) {
  return (
    <header className="@container flex w-full flex-col items-center text-center">
      <Poster as="h2" text={text} most={most} />
      {children && <div className="mt-3.5 max-w-[58ch] text-pretty text-[1.08rem] text-mist">{children}</div>}
    </header>
  )
}
