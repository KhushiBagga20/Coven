import { useEffect, useState } from 'react'
import { Check, Link2 } from 'lucide-react'

import { spaceLook } from '@/components/coven/SpaceArt'
import type { Room } from '@/features/rooms/api'
import { inviteLink } from '@/lib/routes'

/** The space's name, painted on its own wall, and the way to let people in. */
export function RoomSign({ room, ink }: { room: Room; ink: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2200)
    return () => window.clearTimeout(timer)
  }, [copied])

  return (
    <div className="pointer-events-auto max-w-[min(30rem,64vw)]" style={{ color: ink }}>
      <h1 className="font-poster truncate text-[clamp(1.5rem,3vw,2.7rem)]">{room.name}</h1>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3.5 gap-y-1">
        <span className="hidden font-medium sm:inline">{spaceLook(room.type, room.id).name}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(inviteLink(room.slug))
              setCopied('yes')
            } catch {
              setCopied('no')
            }
          }}
          className="flex min-h-9 items-center gap-2 rounded-full bg-ink px-3.5 text-[0.85rem] font-semibold text-chalk transition-colors hover:bg-elevated"
        >
          {copied === 'yes' ? <Check aria-hidden className="size-4 text-mint" /> : <Link2 aria-hidden className="size-4" />}
          <span aria-live="polite">{copied === 'yes' ? 'Invite link copied' : copied === 'no' ? `The code is ${room.slug}` : 'Invite someone'}</span>
        </button>
      </div>
    </div>
  )
}
