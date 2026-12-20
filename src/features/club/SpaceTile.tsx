import { Link } from 'react-router-dom'

import { SpaceArt, spaceLook } from '@/components/coven/SpaceArt'
import { Grain } from '@/components/coven/Pieces'
import { Portrait } from '@/features/avatar/Portrait'
import { avatarFor } from '@/features/avatar/codec'
import type { Room } from '@/features/rooms/api'
import { dashboardPath } from '@/lib/routes'
import { cn, type CSSVars } from '@/lib/utils'

/** The people in a space, overlapping, with whoever is there now in front. */
export function Faces({ room, max = 4, className, size = 'size-9' }: { room: Room; max?: number; className?: string; size?: string }) {
  const online = new Set(room.online)
  const people = [...room.members].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)))
  return (
    <span className={cn('flex items-center', className)}>
      {people.slice(0, max).map((member, i) => (
        <span key={member.id} className={cn(i > 0 && '-ml-2.5')} style={{ zIndex: max - i }}>
          <Portrait avatar={avatarFor(member.id, member.avatar)} name={member.name} live={online.has(member.id)} className={size} />
        </span>
      ))}
      {people.length > max && <span className="ml-1.5 text-[0.9rem] font-semibold">+{people.length - max}</span>}
    </span>
  )
}

export const hereLine = (room: Room) => (room.online.length === 0 ? null : room.online.length === 1 ? '1 here now' : `${room.online.length} here now`)

/** A space, as the lid of its box. */
export function SpaceTile({ room, note, className, i = 0, big = false }: { room: Room; note?: string; className?: string; i?: number; big?: boolean }) {
  const look = spaceLook(room.type, room.id)
  const here = hereLine(room)
  return (
    <Link
      to={dashboardPath(room.id)}
      className={cn('tile tile-link deal flex flex-col justify-between', className)}
      style={{ background: look.ground, color: look.type, '--i': i, '--tip': i % 2 ? '0.6deg' : '-0.6deg' } as CSSVars}
    >
      <SpaceArt type={room.type} id={room.id} className={cn('tile-art absolute inset-x-0 bottom-0 -z-10 w-full origin-bottom', big ? 'h-[82%]' : 'h-full')} />
      <Grain className="-z-10" />
      <span className={cn('block', big ? 'p-6 md:p-8' : 'p-5')}>
        <span className={cn('font-poster block break-words', big ? 'text-[clamp(2.3rem,4.6vw,4.4rem)]' : 'text-[clamp(1.6rem,2.3vw,2.2rem)]')}>{room.name}</span>
        <span className="mt-2 block text-[0.95rem] font-medium">{note ?? look.name}</span>
      </span>
      <span className={cn('flex items-end justify-between gap-2', big ? 'p-6 md:p-7' : 'p-4')}>
        <Faces room={room} max={big ? 5 : 3} size={big ? 'size-12' : 'size-9'} />
        {here && <span className="rounded-full bg-ink px-3.5 py-1.5 text-[0.85rem] font-semibold text-mint">{here}</span>}
      </span>
    </Link>
  )
}
