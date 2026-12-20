import { Crown } from 'lucide-react'

import { cn } from '@/lib/utils'

export type PlateStatus = 'here' | 'away'

/** The tag over somebody's head. The only place their name appears in the scene. */
export function Nameplate({ name, status, owner = false, you = false, className }: { name: string; status: PlateStatus; owner?: boolean; you?: boolean; className?: string }) {
  return (
    <div className={cn('flex max-w-36 items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.85rem] font-semibold sm:max-w-44 sm:px-3.5', you ? 'bg-butter text-ink' : 'bg-ink text-chalk', status === 'away' && 'opacity-60', className)}>
      {owner && <Crown aria-label="Owner of this space" className={cn('size-3.5 shrink-0', you ? 'text-ink' : 'text-butter')} />}
      <span className="truncate">{name}</span>
      {you && <span className="sr-only">(you)</span>}
    </div>
  )
}
