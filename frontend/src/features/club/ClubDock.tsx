import { useState } from 'react'
import { IdCard, LogOut } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import type { Piece } from '@/features/deck/court'
import { Face } from '@/features/people/Face'
import { PieceIcon } from '@/features/deck/pieces'
import { lookFor } from '@/features/people/look'
import { Dock, DockGap, DockMenu, KeyFace, keyLook, menuBox, menuItem } from '@/features/dock/Dock'
import { Go, useGo } from '@/features/play/Curtain'
import { CLUB } from '@/lib/routes'

const PAGES: { to: string; label: string; piece: Piece }[] = [
  { to: CLUB.home, label: 'Spaces', piece: 'rook' },
  { to: CLUB.games, label: 'Games', piece: 'knight' },
  { to: CLUB.commons, label: 'Open', piece: 'pawn' },
]

/** Outside a space: three places to be, and you. */
export function ClubDock() {
  const { pathname } = useLocation()
  return (
    <Dock label="Coven">
      {PAGES.map(({ to, label, piece }) => (
        <Go key={to} to={to} aria-current={pathname === to ? 'page' : undefined} className={keyLook(pathname === to)}>
          <KeyFace on={pathname === to} icon={<PieceIcon piece={piece} className="h-5.5 md:h-5" />}>{label}</KeyFace>
        </Go>
      ))}
      <DockGap />
      <You on={pathname === CLUB.card} />
    </Dock>
  )
}

function You({ on }: { on: boolean }) {
  const { user, signOut } = useAuth()
  const go = useGo()
  const { pathname } = useLocation()
  const [leaving, setLeaving] = useState(false)
  if (!user) return null
  return (
    <DockMenu.Root>
      <DockMenu.Trigger aria-label={`${user.name}, your menu`} aria-current={on ? 'page' : undefined} className={keyLook(on)}>
        <KeyFace on={on} icon={<Face look={lookFor(user.id, user.avatar)} className="block size-5.5 md:size-7" />}>You</KeyFace>
      </DockMenu.Trigger>
      <DockMenu.Portal>
        <DockMenu.Content side="top" align="end" sideOffset={14} collisionPadding={12} className={menuBox}>
          <p className="px-3 pb-2 pt-1.5"><span className="block font-semibold">{user.name}</span><span className="block truncate text-[0.95rem] text-dusk">{user.email}</span></p>
          <DockMenu.Item onSelect={() => go(CLUB.card, { state: { from: pathname } })} className={menuItem}><IdCard aria-hidden className="size-5" /> Change how you look</DockMenu.Item>
          <DockMenu.Item
            disabled={leaving}
            onSelect={async () => {
              setLeaving(true)
              await signOut()
              go('/')
            }}
            className={menuItem}
          >
            <LogOut aria-hidden className="size-5" /> Sign out
          </DockMenu.Item>
        </DockMenu.Content>
      </DockMenu.Portal>
    </DockMenu.Root>
  )
}
