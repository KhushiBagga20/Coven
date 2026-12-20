import { Link } from 'react-router-dom'

import { coverOf, kindLabel } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { avatarFor } from '@/features/avatar/codec'
import { Portrait } from '@/features/avatar/Portrait'
import type { Room } from '@/features/rooms/api'
import { dashboardPath } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

/** The people in a space, overlapping, whoever is there now first. */
export function Faces({ room, max = 4, className, size = 'size-9' }: { room: Room; max?: number; className?: string; size?: string }) {
  const online = new Set(room.online)
  const people = [...room.members].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)))
  return (
    <span className={cn('flex items-center', className)}>
      {people.slice(0, max).map((member, i) => (
        <span key={member.id} className={cn(i > 0 && '-ml-2')} style={{ zIndex: max - i }}>
          <Portrait avatar={avatarFor(member.id, member.avatar)} name={member.name} live={online.has(member.id)} className={size} />
        </span>
      ))}
      {people.length > max && <span className="ml-1.5 text-[0.95rem] font-semibold">+{people.length - max}</span>}
    </span>
  )
}

export const hereLine = (room: Room) => (room.online.length === 0 ? null : room.online.length === 1 ? '1 here now' : `${room.online.length} here now`)

/** A space: its print, its name, and who is in. */
export function SpaceCard({ room, note, i = 0 }: { room: Room; note?: string; i?: number }) {
  const here = hereLine(room)
  return (
    <Link to={dashboardPath(room.id)} className="arrive group block rounded-[0.9rem] outline-offset-8" style={{ '--i': i } as CSSVars}>
      <Print name={coverOf(room.type, room.id)} className="aspect-[5/4]" />
      <span className="mt-3.5 flex items-start justify-between gap-4">
        <span className="min-w-0">
          <span className="title title-m block group-hover:text-ultra">{room.name}</span>
          <span className="mt-1.5 block text-mist">{here ? <strong className="font-semibold text-emerald-600">{here}</strong> : (note ?? kindLabel(room.type))}</span>
        </span>
        <Faces room={room} max={3} className="pt-0.5" />
      </span>
    </Link>
  )
}
