import { useState } from 'react'
import { Dices, DoorOpen, House, IdCard, LogOut, Plus } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Link, NavLink, useNavigate } from 'react-router-dom'

import { spaceCourt } from '@/components/coven/kinds'
import { Mark } from '@/components/coven/Wordmark'
import { useAuth } from '@/features/auth/AuthContext'
import { CourtCard } from '@/features/deck/CourtCard'
import { Face } from '@/features/deck/Face'
import { cardFor } from '@/features/deck/player'
import type { Room } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'
import { cn } from '@/lib/utils'

export const PAGES = [
  { to: CLUB.home, label: 'Home', icon: House },
  { to: CLUB.games, label: 'Games', icon: Dices },
  { to: CLUB.commons, label: 'Open', icon: DoorOpen },
]

export const menuItem = 'flex cursor-pointer items-center gap-3 rounded-[0.7rem] px-3 py-2.5 font-medium outline-none data-[highlighted]:bg-elevated data-[disabled]:opacity-45'
export const menuBox = 'arrive z-[190] min-w-60 rounded-[1.1rem] bg-deep p-1.5 shadow-[0_1.5rem_3rem_-1rem_rgb(4_11_9/0.9),0_0_0_1px_var(--color-line)]'

/**
 * Down the left of everything: where you can go, and every space you hold.
 *
 * The same rail on Home and inside a space, so moving between two spaces is
 * one press wherever you are, and you can see from anywhere who's in.
 */
export function Rail({ rooms, activeId }: { rooms: Room[]; activeId?: string }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-[146] hidden w-(--rail) flex-col items-center bg-abyss pb-3 pt-3.5 min-[900px]:flex">
      <Link to={CLUB.home} aria-label="Coven, home" className="rounded-xl"><Mark className="size-11" /></Link>
      <nav aria-label="Coven" className="mt-3 flex w-full flex-col items-center gap-1 px-2">
        {PAGES.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end className={({ isActive }) => cn('flex w-full flex-col items-center gap-1 rounded-[0.9rem] py-2 text-[0.8rem] font-semibold transition-colors', isActive ? 'bg-elevated text-chalk' : 'text-dusk hover:bg-deep hover:text-chalk')}>
            <Icon aria-hidden className="size-[1.3rem]" strokeWidth={2} />{label}
          </NavLink>
        ))}
      </nav>
      <nav aria-label="Your spaces" data-lenis-prevent className="scrollbar-none mt-3 flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto border-t border-line pb-3 pt-4">
        {/* In the order they were made, so nothing moves under your hand. */}
        {[...rooms].sort((a, b) => (a.id < b.id ? -1 : 1)).map((room) => {
          const here = room.online.length
          return (
            <Link key={room.id} to={dashboardPath(room.id)} aria-current={room.id === activeId ? 'page' : undefined} aria-label={`${room.name}${here ? `, ${here} here` : ''}`} title={room.name} className="group relative block w-11 shrink-0 rounded-md outline-offset-4">
              {room.id === activeId && <span aria-hidden className="absolute -left-5 top-1/2 h-9 w-1.5 -translate-y-1/2 rounded-r-full bg-chalk" />}
              <span className={cn('block transition-[transform,opacity] duration-200 group-hover:-translate-y-0.5 group-hover:opacity-100', room.id !== activeId && !here && 'opacity-70')}><CourtCard court={spaceCourt(room.type, room.id)} /></span>
              {here > 0 && <span aria-hidden className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-abyss bg-mint px-1 text-[0.75rem] font-bold leading-none text-press">{here}</span>}
            </Link>
          )
        })}
        <Link to={`${CLUB.home}?new`} aria-label="New space" title="New space" className="grid aspect-[5/7] w-11 shrink-0 place-items-center rounded-md bg-deep text-dusk transition-colors hover:bg-elevated hover:text-chalk"><Plus aria-hidden className="size-5" /></Link>
      </nav>
      <You />
    </aside>
  )
}

/** Your card, and what you can do about it. */
export function You({ className }: { className?: string }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)
  if (!user) return null
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={`${user.name}, your menu`} className={cn('rounded-[28%] outline-offset-2', className)}><Face card={cardFor(user.id, user.avatar)} className="size-11" /></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" align="start" sideOffset={12} collisionPadding={12} className={menuBox}>
          <p className="px-3 pb-2 pt-1.5"><span className="block font-semibold">{user.name}</span><span className="block truncate text-[0.95rem] text-dusk">{user.email}</span></p>
          <DropdownMenu.Item onSelect={() => navigate(CLUB.card)} className={menuItem}><IdCard aria-hidden className="size-5" /> Change your card</DropdownMenu.Item>
          <DropdownMenu.Item
            disabled={leaving}
            onSelect={async () => {
              setLeaving(true)
              await signOut()
              navigate('/')
            }}
            className={menuItem}
          >
            <LogOut aria-hidden className="size-5" /> Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
