import type { ReactNode } from 'react'

import { Face } from '@/features/people/Face'
import { lookFor } from '@/features/people/look'
import type { Room } from '@/features/rooms/api'
import { cn } from '@/lib/utils'

/** The people in a space, whoever is there now first. */
export function Faces({ room, max = 4, className, size = 'size-8' }: { room: Room; max?: number; className?: string; size?: string }) {
  const online = new Set(room.online)
  const people = [...room.members].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)))
  return (
    <span className={cn('flex items-center gap-1.5', className)}>
      {people.slice(0, max).map((member) => <Face key={member.id} look={lookFor(member.id, member.avatar)} name={member.name} live={online.has(member.id)} className={size} />)}
      {people.length > max && <span className="text-[0.95rem] font-semibold text-mist">+{people.length - max}</span>}
    </span>
  )
}

export const hereLine = (room: Room) => (room.online.length === 0 ? null : room.online.length === 1 ? '1 here now' : `${room.online.length} here now`)

/** What goes under any card. */
export function CardText({ title, children }: { title: string; children?: ReactNode }) {
  return <span className="mt-3.5 block"><span className="title title-s block">{title}</span>{children && <span className="mt-0.5 block text-mist">{children}</span>}</span>
}
