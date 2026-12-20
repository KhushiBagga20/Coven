import { Suspense } from 'react'

import { ModelBoundary } from '@/components/background/ModelBoundary'
import { CovenLoader } from '@/components/mobius/Mobius'
import { Standing } from '@/features/avatar/Portrait'
import { Nameplate, type PlateStatus } from '@/features/dashboard/hub/Nameplate'
import type { RoomTheme } from '@/features/dashboard/hub/themes'
import { luminance } from '@/features/print/inks'
import type { PointerTilt } from '@/hooks/usePointerTilt'
import { usePageVisible } from '@/hooks/usePageVisible'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import type { Character } from '@/lib/characters'
import { lazyChunk } from '@/lib/lazyChunk'
import { canRender3D } from '@/lib/webgl'
import { plates } from './plates'

const TableScene = lazyChunk(() => import('@/features/dashboard/hub/TableScene'))

export type HubMember = { id: string; name: string; status: PlateStatus; owner: boolean; you: boolean; character: Character }

/**
 * Everyone in the space, round its table.
 *
 * One canvas holds the whole party, because browsers cap how many a page may
 * have. Without WebGL the same people stand in a row as pictures, and
 * everything that depends on finding them still works.
 */
export function CharacterParty({ members, tilt, theme, insetRight = 0, covered = false }: {
  members: HubMember[]
  tilt: PointerTilt
  theme: RoomTheme
  /** Rem of space the chat is occupying, so the table stays centred. */
  insetRight?: number
  /**
   * Whether an activity is on top. The table stays mounted, so coming back is
   * instant, but it stops drawing.
   */
  covered?: boolean
}) {
  const reduced = usePrefersReducedMotion()
  const visible = usePageVisible()
  const still = reduced || covered || !visible
  const flat = (
    <div className="absolute inset-x-0 bottom-[14%] flex h-[66%] items-end justify-center gap-2 px-4 md:gap-8">
      {members.map((member) => (
        <div key={member.id} className="flex h-full min-w-0 max-w-52 flex-1 flex-col items-center justify-end gap-3">
          <div data-hub-member={member.id} data-hub-name={member.name}><Nameplate name={member.name} status={member.status} owner={member.owner} you={member.you} /></div>
          <Standing avatar={member.character.avatar} name={member.name} className="min-h-0 w-full flex-1" />
        </div>
      ))}
    </div>
  )

  return (
    <div data-hub-stage className="absolute inset-y-0 left-0 transition-[right] duration-350 ease-glass" style={{ right: `${insetRight}rem`, background: theme.ground }}>
      {canRender3D() ? (
        <ModelBoundary fallback={flat}>
          <Suspense fallback={<CovenLoader mood="room" tone={luminance(theme.ground) < 0.3 ? 'night' : 'day'} className="absolute inset-0" />}>
            <TableScene sitters={members.map((member) => ({ id: member.id, avatar: member.character.avatar }))} theme={theme} tilt={tilt} still={still} />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {members.map((member) => (
                <div
                  key={member.id}
                  ref={(node) => {
                    if (node) plates.set(member.id, node)
                    else plates.delete(member.id)
                  }}
                  className="absolute left-0 top-0"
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
      ) : flat}
    </div>
  )
}
