import { Link } from 'react-router-dom'

import { coverOf } from '@/components/coven/kinds'
import { Print } from '@/components/coven/Print'
import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { JoinForm } from '@/features/club/DoorForms'
import { Faces, hereLine } from '@/features/club/SpaceTile'
import { RoomSettings } from '@/features/dashboard/components/RoomSettings'
import { findTheme, ROOM_THEMES } from '@/features/dashboard/hub/themes'
import type { HubPreferences } from '@/features/dashboard/hub/usePreferences'
import type { Room, RoomChanges } from '@/features/rooms/api'
import { CLUB } from '@/lib/routes'
import type { SpacePanel } from './SpaceBar'

/** The three things worth a panel: this space, the other ones, and your view of it. */
export function SpaceSheets({ panel, onClose, room, rooms, loading, selfId, onSave, onWalkIn, onJoin, preferences, onPreferences }: {
  panel: SpacePanel | null
  onClose: () => void
  room: Room
  rooms: Room[]
  loading: boolean
  selfId: string | undefined
  onSave: (changes: RoomChanges) => Promise<Room>
  onWalkIn: (room: Room) => void
  onJoin: (code: string) => Promise<Room>
  preferences: HubPreferences
  onPreferences: (patch: Partial<HubPreferences>) => void
}) {
  const chosen = findTheme(preferences.sceneId)
  return (
    <>
      <Sheet side open={panel === 'space'} onClose={onClose} title="About this space" lead={room.ownerId === selfId ? 'It’s yours, so you can change any of this. Everyone in it sees what you change.' : undefined}>
        <RoomSettings room={room} selfId={selfId} onSave={onSave} />
      </Sheet>

      <Sheet side open={panel === 'switch'} onClose={onClose} title="Your spaces">
        {loading ? <CovenLoader line="Fetching your spaces" /> : (
          <ul className="mb-9">
            {rooms.map((entry) => (
              <li key={entry.id} className="hair">
                <button type="button" disabled={entry.id === room.id} onClick={() => onWalkIn(entry)} className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-[0.9rem] px-3 py-3.5 text-left enabled:hover:bg-deep">
                  <Print name={coverOf(entry.type, entry.id)} className="h-14 w-18 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="title title-s block truncate pb-0.5">{entry.name}</span><span className="block text-mist">{entry.id === room.id ? 'You’re here' : (hereLine(entry) ?? 'Nobody in just now')}</span></span>
                  <Faces room={entry} max={3} size="size-8" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <JoinForm onJoin={onJoin} />
        <Link to={`${CLUB.spaces}?new`} className="btn mt-6 w-full">Make a new space</Link>
      </Sheet>

      <Sheet side open={panel === 'look'} onClose={onClose} title="Table colours" lead="Only you see this. Everyone prints their own.">
        <fieldset className="grid grid-cols-2 gap-5">
          <legend className="sr-only">Colours</legend>
          {ROOM_THEMES.map((theme) => (
            <label key={theme.id} className="group cursor-pointer">
              <input type="radio" name="theme" checked={theme.id === chosen.id} onChange={() => onPreferences({ sceneId: theme.id })} className="sr-only" />
              <span className="block overflow-hidden rounded-[0.9rem] border-[1.5px] border-line group-has-[:checked]:border-chalk group-has-[:checked]:shadow-[0_0_0_2px_var(--color-chalk)] group-has-[:focus-visible]:outline-3 group-has-[:focus-visible]:outline-offset-3 group-has-[:focus-visible]:outline-signal" style={{ background: theme.ground }}>
                <svg viewBox="0 0 160 110" aria-hidden className="block w-full">
                  <path d="M62 78q40 22 92-6 4 18-30 26-40 8-62-20z" fill={theme.shadow} />
                  <ellipse cx="80" cy="66" rx="52" ry="28" fill={theme.edge} />
                  <ellipse cx="80" cy="62" rx="52" ry="28" fill={theme.table} />
                  {([[80, 26], [30, 46], [130, 46], [24, 74], [136, 74]] as const).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="8" fill={theme.seat} />)}
                </svg>
              </span>
              <span className="mt-2 block font-semibold">{theme.label}</span>
            </label>
          ))}
        </fieldset>
        <Link to={CLUB.wardrobe} className="btn mt-9 w-full">Change your own look</Link>
      </Sheet>
    </>
  )
}
