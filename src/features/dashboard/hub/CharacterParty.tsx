import { Suspense } from 'react'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { Grain, Piece } from '@/components/coven/Pieces'
import { CovenLoader } from '@/components/mobius/Mobius'
import { Standing } from '@/features/avatar/Portrait'
import { Nameplate, type PlateStatus } from '@/features/dashboard/hub/Nameplate'
import type { RoomTheme } from '@/features/dashboard/hub/themes'
import type { PointerTilt } from '@/hooks/usePointerTilt'
import { usePageVisible } from '@/hooks/usePageVisible'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import type { Character } from '@/lib/characters'
import { lazyChunk } from '@/lib/lazyChunk'
import { canRender3D } from '@/lib/webgl'
import { plates } from './plates'

const Clubhouse = lazyChunk(() => import('@/features/dashboard/hub/Clubhouse'))

export type HubMember = {
  id: string
  name: string
  status: PlateStatus
  owner: boolean
  you: boolean
  character: Character
}

/** The wall: one flat colour and an enormous, faint game painted on it. */
function Wall({ theme }: { theme: RoomTheme }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden" style={{ background: theme.wall }}>
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="size-full" fill={theme.mural}>
        <circle cx="720" cy="330" r="330" />
        <path d="M0 0H180V180H0zM180 180H360V360H180zM0 360H180V540H0zM1260 0H1440V180H1260zM1080 180H1260V360H1080zM1260 360H1440V540H1260z" />
      </svg>
      <Grain />
    </div>
  )
}

/**
 * Everyone in the space, round its table.
 *
 * One canvas holds the whole party, because browsers cap how many a page may
 * have. Without WebGL the same people stand in the same room as pictures, and
 * everything that depends on finding them still works.
 */
export function CharacterParty({
  members,
  tilt,
  theme,
  insetRight = 0,
  covered = false,
  clear = 0,
}: {
  members: HubMember[]
  tilt: PointerTilt
  theme: RoomTheme
  /** Rem of space the side panel is occupying, so the party stays centred. */
  insetRight?: number
  /**
   * Whether a full-screen activity is on top. The party stays mounted, so
   * leaving Watch puts you back in the room you left, but it stops drawing.
   */
  covered?: boolean
  /** Pixels the controls take from each side. */
  clear?: number
}) {
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const still = reduced || covered || !visible
  const flat = (
    <div className="absolute inset-x-0 bottom-[16%] flex h-[58%] items-end justify-center gap-2 px-4 md:gap-8">
      {members.map((member) => (
        <div key={member.id} className="flex h-full min-w-0 max-w-64 flex-1 flex-col items-center justify-end gap-3">
          <div data-hub-member={member.id} data-hub-name={member.name}><Nameplate name={member.name} status={member.status} owner={member.owner} you={member.you} /></div>
          <Standing avatar={member.character.avatar} name={member.name} className="min-h-0 flex-1" />
        </div>
      ))}
    </div>
  )

  return (
    <div data-hub-stage className="absolute inset-y-0 left-0 transition-[right] duration-500 ease-glass" style={{ right: `${insetRight}rem` }}>
      <Wall theme={theme} />
      {canRender3D() ? (
        <ModelBoundary fallback={flat}>
          <Suspense fallback={<CovenLoader mood="room" className="absolute inset-0 bg-transparent" />}>
            <Clubhouse sitters={members.map((member) => ({ id: member.id, avatar: member.character.avatar }))} theme={theme} tilt={tilt} still={still} clear={clear} />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {members.map((member) => (
                <div
                  key={member.id}
                  ref={(node) => {
                    if (node) plates.set(member.id, node)
                    else plates.delete(member.id)
                  }}
                  className="absolute left-0 top-0 will-change-transform"
                  /* Off screen until the scene has said where this person is. */
                  style={{ transform: 'translate(-999px, 0)' }}
                >
                  <div data-hub-member={member.id} data-hub-name={member.name}>
                    <Nameplate name={member.name} status={member.status} owner={member.owner} you={member.you} />
                  </div>
                </div>
              ))}
            </div>
          </Suspense>
        </ModelBoundary>
      ) : (
        <>
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 size-full">
            <path d="M0 690H1440V900H0z" fill={theme.floor[1]} />
            <Piece kind="rook" x={150} y={760} scale={2} />
            <Piece kind="queen" x={1300} y={760} scale={1.9} tone="ink" />
          </svg>
          {flat}
        </>
      )}
    </div>
  )
}
