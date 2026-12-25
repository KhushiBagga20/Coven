import { useState } from 'react'
import { ChevronsUpDown, Copy, DoorClosed, DoorOpen, LayoutGrid, MessageCircle, Mic, MicOff, PawPrint, PictureInPicture2, Settings2, UserPlus, Video } from 'lucide-react'

import { spaceCourt } from '@/components/coven/kinds'
import type { ActivityId } from '@/features/dashboard/hub/activities'
import { ACTIVITY_SUITS } from '@/features/deck/activities'
import { CourtCard } from '@/features/deck/CourtCard'
import { RED, SUITS } from '@/features/deck/inks'
import { PieceIcon, Pip } from '@/features/deck/pieces'
import { Dock, DockGap, DockMenu, KeyFace, keyLook, menuBox, menuItem } from '@/features/dock/Dock'
import { useGo } from '@/features/play/Curtain'
import type { useMeshCall } from '@/features/room-panel/useMeshCall'
import type { Room } from '@/features/rooms/api'
import type { Door } from '@/features/space/useDoor'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { CLUB, dashboardPath, inviteLink } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PLACES: { id: ActivityId; label: string }[] = [
  { id: 'watch', label: 'Watch' },
  { id: 'music', label: 'Listen' },
  { id: 'games', label: 'Play' },
  { id: 'study', label: 'Study' },
]

/**
 * Inside a space: which one, what it's doing, and talking to the people in it.
 *
 * It never changes, whatever is open above it. An activity brings its own
 * controls for the thing itself and none for getting around.
 */
export function SpaceDock({ room, rooms, door, activity, live, onGo, call, facesOn, onFaces, talkOpen, unread, onTalk, onAbout, onPet, petName, inset }: {
  room: Room
  rooms: Room[]
  door: Door
  activity: ActivityId | null
  /** Activities with something going on in them right now. */
  live: Partial<Record<ActivityId, boolean>>
  onGo: (activity: ActivityId | null) => void
  call: ReturnType<typeof useMeshCall>
  /** The floating window with somebody's face in it. */
  facesOn: boolean
  onFaces: () => void
  talkOpen: boolean
  unread: number
  onTalk: () => void
  onAbout: () => void
  onPet: () => void
  petName: string | null
  inset: number
}) {
  const onCall = call.status === 'live'
  /* On a phone the chat covers everything, so it is where you are. Beside a room, it isn't. */
  const inChat = useMediaQuery('(max-width: 767px)') && talkOpen
  const at = inChat ? 'chat' : activity
  const to = (next: ActivityId | null) => {
    if (inChat) onTalk()
    onGo(next)
  }
  return (
    <Dock label="In this space" inset={inset}>
      <RoomMenu room={room} rooms={rooms} door={door} onAbout={onAbout} onPet={onPet} petName={petName} className="flex items-center gap-2.5 rounded-[0.7rem] pl-1 pr-2.5 hover:bg-elevated max-md:hidden">
        <span className="w-7.5 shrink-0"><CourtCard court={spaceCourt(room.type, room.id)} /></span>
        <span className="max-w-36 truncate font-semibold @max-[56rem]:hidden">{room.name}</span>
        <ChevronsUpDown aria-hidden className="size-4 text-dusk" />
      </RoomMenu>
      <DockGap />
      <button type="button" onClick={() => to(null)} aria-current={at === null ? 'page' : undefined} className={keyLook(at === null)}>
        <KeyFace on={at === null} icon={<PieceIcon piece="king" className="h-5.5 md:h-5" />}>Table</KeyFace>
      </button>
      {PLACES.map(({ id, label }) => {
        const suit = ACTIVITY_SUITS[id]
        const on = at === id
        return (
          <button key={id} type="button" onClick={() => to(id)} aria-current={on ? 'page' : undefined} className={keyLook(on)}>
            <KeyFace on={on} lit={live[id]} icon={<Pip suit={suit} className={cn('size-5.5 md:size-5', SUITS[suit].ink === RED && 'text-hearts')} />}>{label}</KeyFace>
          </button>
        )
      })}
      <DockGap />
      <button type="button" onClick={() => (onCall ? call.leave() : void call.join(true))} disabled={call.status === 'requesting'} aria-pressed={onCall} title={call.status === 'denied' ? 'Your browser is blocking the microphone' : onCall ? 'Leave voice' : call.othersOnCall ? `${call.othersOnCall} talking. Join them` : 'Talk out loud'} className={cn(keyLook(false, true), 'max-md:hidden', onCall && 'bg-hearts text-bone! hover:bg-hearts/85')}>
        <KeyFace on={false} bare lit={!onCall && call.othersOnCall > 0} icon={onCall ? <Mic aria-hidden className="size-5.5" /> : <MicOff aria-hidden className="size-5.5" />}>{onCall ? 'Leave voice' : call.status === 'requesting' ? 'Asking for the microphone' : 'Join voice'}</KeyFace>
      </button>
      <button type="button" onClick={onFaces} disabled={call.status === 'requesting'} aria-pressed={facesOn} title={!onCall ? 'Start a video call' : facesOn ? 'Hide faces' : 'Show faces'} className={cn(keyLook(false, true), 'max-md:hidden', facesOn && 'bg-elevated text-chalk')}>
        <KeyFace on={false} bare icon={onCall ? <PictureInPicture2 aria-hidden className="size-5.5" /> : <Video aria-hidden className="size-5.5" />}>{!onCall ? 'Start a video call' : facesOn ? 'Hide faces' : 'Show faces'}</KeyFace>
      </button>
      <button type="button" onClick={onTalk} aria-pressed={talkOpen} title="Chat" className={cn(keyLook(inChat, true), talkOpen && !inChat && 'bg-elevated text-chalk')}>
        <KeyFace on={inChat} bare count={talkOpen ? 0 : unread} icon={<MessageCircle aria-hidden className="size-5.5" />}>Chat</KeyFace>
      </button>
    </Dock>
  )
}

/** This space, and the way to the others. */
export function RoomMenu({ room, rooms, door, onAbout, onPet, petName, className, side = 'top', children }: { room: Room; rooms: Room[]; door: Door; onAbout: () => void; onPet: () => void; petName: string | null; className?: string; side?: 'top' | 'bottom'; children: React.ReactNode }) {
  const go = useGo()
  const [copied, setCopied] = useState(false)
  const invite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(room.slug))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      /* No clipboard: the space's own page shows the code to copy by hand. */
      onAbout()
    }
  }
  const others = rooms.filter((entry) => entry.id !== room.id).sort((a, b) => b.online.length - a.online.length).slice(0, 5)
  return (
    <DockMenu.Root>
      <DockMenu.Trigger aria-label={`${room.name}: this space, and your others`} className={className}>{children}</DockMenu.Trigger>
      <DockMenu.Portal>
        <DockMenu.Content side={side} align={side === 'top' ? 'start' : 'center'} sideOffset={14} collisionPadding={12} className={menuBox}>
          {door.closed || door.full
            ? <p className="px-3 py-2 text-mist">{door.closed ? 'Closed to new people' : 'Every seat is taken'}</p>
            : <DockMenu.Item onSelect={(event) => { event.preventDefault(); void invite() }} className={menuItem}><Copy aria-hidden className="size-5" /> {copied ? 'Invite link copied' : 'Copy invite link'}</DockMenu.Item>}
          {door.yours && <DockMenu.Item onSelect={() => door.setClosed(!door.closed)} className={menuItem}>{door.closed ? <DoorOpen aria-hidden className="size-5" /> : <DoorClosed aria-hidden className="size-5" />} {door.closed ? 'Let new people in' : 'Close to new people'}</DockMenu.Item>}
          {door.hidden && !door.closed && !door.full && <DockMenu.Item onSelect={() => door.setHidden(false)} className={menuItem}><UserPlus aria-hidden className="size-5" /> Show the empty place</DockMenu.Item>}
          <DockMenu.Item onSelect={onAbout} className={menuItem}><Settings2 aria-hidden className="size-5" /> About this space</DockMenu.Item>
          <DockMenu.Item onSelect={onPet} className={menuItem}><PawPrint aria-hidden className="size-5" /> {petName ?? 'Adopt a pet'}</DockMenu.Item>
          <DockMenu.Separator className="hair my-1.5" />
          {others.map((entry) => (
            <DockMenu.Item key={entry.id} onSelect={() => go(dashboardPath(entry.id))} className={cn(menuItem, 'py-1.5')}>
              <span className="w-6 shrink-0"><CourtCard court={spaceCourt(entry.type, entry.id)} /></span>
              <span className="min-w-0 max-w-52 flex-1 truncate">{entry.name}</span>
              {entry.online.length > 0 && <span className="flex items-center gap-2 text-candle"><span aria-hidden className="lit" />{entry.online.length}<span className="sr-only"> here now</span></span>}
            </DockMenu.Item>
          ))}
          <DockMenu.Item onSelect={() => go(CLUB.home)} className={menuItem}><LayoutGrid aria-hidden className="size-5" /> All your spaces</DockMenu.Item>
        </DockMenu.Content>
      </DockMenu.Portal>
    </DockMenu.Root>
  )
}
