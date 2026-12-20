import { cn } from '@/lib/utils'

export type PlateStatus = 'here' | 'away'

/** A name, over somebody's head. The only place it appears in the scene. */
export function Nameplate({ name, status, owner = false, you = false, className }: { name: string; status: PlateStatus; owner?: boolean; you?: boolean; className?: string }) {
  return (
    <div className={cn('max-w-40 truncate rounded-full border-[1.5px] border-press px-3 py-0.5 text-[0.95rem] font-semibold', you ? 'bg-press text-paper' : 'bg-card text-press', status === 'away' && 'opacity-60', className)} title={owner ? `${name}, whose space this is` : name}>
      {you ? 'You' : name}
    </div>
  )
}
