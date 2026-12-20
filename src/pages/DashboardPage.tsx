import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { dashboardPath } from '@/lib/routes'

import { useMediaQuery } from '@/hooks/useMediaQuery'
import { AnimatePresence, motion } from 'framer-motion'
import { House, LogOut, MessagesSquare, Settings2, Users } from 'lucide-react'

import { useAuth } from '@/features/auth/AuthContext'
import { ActivityStage } from '@/features/dashboard/hub/ActivityStage'
import { ACTIVITIES, type ActivityId } from '@/features/dashboard/hub/activities'
import { CharacterParty, type HubMember } from '@/features/dashboard/hub/CharacterParty'
import { FunDock } from '@/features/fun/FunDock'
import { FunLayer } from '@/features/fun/FunLayer'
import { PetCorner } from '@/features/pet/PetCorner'
import { useFun } from '@/features/fun/useFun'
import { HubDrawer } from '@/features/dashboard/hub/HubDrawer'
import { HubDock } from '@/features/dashboard/hub/HubDock'
import { HubRail, type RailItem } from '@/features/dashboard/hub/HubRail'
import { MusicLoaded } from '@/features/dashboard/hub/useMusicLoaded'
import { HubSettings } from '@/features/dashboard/hub/HubSettings'
import { RoomSettings } from '@/features/dashboard/components/RoomSettings'
import { RoomList } from '@/features/dashboard/hub/RoomList'
import { RoomSign } from '@/features/dashboard/hub/RoomSign'
import { findTheme } from '@/features/dashboard/hub/themes'
import { usePreferences } from '@/features/dashboard/hub/usePreferences'
import { VoiceButton } from '@/features/dashboard/hub/VoiceButton'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { StageFailed } from '@/features/dashboard/hub/StageFailed'
import { MusicDock } from '@/features/music/MusicDock'
import { MusicProvider } from '@/features/music/MusicProvider'
import { MusicStage } from '@/features/music/MusicStage'
import { CallInvite } from '@/features/room-panel/CallInvite'
import { RoomPanel, PANEL_MIN_REM, PANEL_WIDTH_REM } from '@/features/room-panel/RoomPanel'
import { useChat } from '@/features/room-panel/useChat'
import { CallAudio } from '@/features/room-panel/CallAudio'
import { FloatingCall } from '@/features/room-panel/FloatingCall'
import { ExtensionBridge } from '@/features/watch/ExtensionBridge'
import { useMeshCall } from '@/features/room-panel/useMeshCall'
import { useWatchPulse } from '@/features/watch/useWatchPulse'
import { WatchInvite } from '@/features/watch/WatchInvite'
import { GamesStage } from '@/features/games/GamesStage'
import { StudyStage } from '@/features/study/StudyStage'
import { WatchStage } from '@/features/watch/WatchStage'
import { CovenLoader } from '@/components/mobius/Mobius'
import { noteAvatars } from '@/features/avatar/known'
import { noteVisit } from '@/features/club/visits'
import { usePresence, type Present } from '@/features/rooms/usePresence'
import { usePresenceWatch } from '@/features/rooms/usePresenceWatch'
import { useRooms } from '@/features/rooms/useRooms'
import { useEntrance } from '@/features/transition/EntranceContext'
import { usePointerTilt } from '@/hooks/usePointerTilt'
import { characterFor } from '@/lib/characters'
import { cn } from '@/lib/utils'

const EASE = [0.16, 1, 0.3, 1] as const

/** How many people stand in the scene before the rest are only a count. */
const MAX_ON_STAGE = 5

type Panel = 'rooms' | 'settings' | 'room'

/**
 * The hub.
 *
 * One screen, fixed, no scroll. Everything the room can do is reachable from
 * where you stand, which is the whole premise — the moment this page scrolls it
 * stops reading as a place and starts reading as a document.
 *
 * Depth that genuinely needs a list (rooms, settings) goes into a drawer, so
 * scrolling always happens inside something that is visibly a panel.
 */
export function DashboardPage() {
  const { user } = useAuth()
  const { phase } = useEntrance()
  const { rooms, loading, error, join, update: updateRoom, setOnline } = useRooms()
  const { preferences, update } = usePreferences(user?.id)
  const tilt = usePointerTilt()

  /*
   * Which room you're standing in, and what you're doing, live in the URL.
   *
   * Held as component state these survived nothing: a refresh dropped you back
   * to the room list, and the back button — with no history entry to pop —
   * walked out of the hub entirely rather than closing what was open. Both read
   * as the app losing your place, because it was.
   *
   * The panel deliberately stays local. It's a disclosure on the current
   * screen, not a place, and putting it in history would mean back-button
   * presses spent dismissing a drawer.
   */
  const navigate = useNavigate()
  /* The room and the activity come from the path: /dashboard/:roomId/:activity */
  const { roomId, activity: activityParam } = useParams()
  const [params] = useSearchParams()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [sideOpen, setSideOpen] = useState(false)
  /** Where the music page should open from — the box of whatever summoned it. */
  const [musicOrigin, setMusicOrigin] = useState<DOMRect | null>(null)
  /** Same, for the watch page. */
  const [watchOrigin, setWatchOrigin] = useState<DOMRect | null>(null)
  /** Same, for the games page. */
  const [gamesOrigin, setGamesOrigin] = useState<DOMRect | null>(null)
  const [studyOrigin, setStudyOrigin] = useState<DOMRect | null>(null)

  const activeRoomId = roomId ?? null
  /* Validated rather than cast — the address is user-editable, and an
     unknown id would otherwise be handed straight to `findActivity`. */
  const activity = ACTIVITIES.some((entry) => entry.id === activityParam)
    ? (activityParam as ActivityId)
    : null

  /*
   * Whether you have stepped out of the room's listening session.
   *
   * Personal, and not the room's business: leaving closes your own socket
   * session and stops your audio, while everyone else carries on. Opening
   * Listen again clears it and rejoins wherever the room has reached.
   */
  const [leftMusic, setLeftMusic] = useState(false)
  const [fightActive, setFightActive] = useState(false)
  /* Whether a song is loaded, reported from inside the music session. */
  const [musicLoaded, setMusicLoaded] = useState(false)
  useEffect(() => {
    if (activity === 'music') setLeftMusic(false)
  }, [activity])

  /*
   * Entering, switching, or leaving a room — one navigation.
   *
   * An activity only means something inside a room, so arriving in one starts
   * you in the room itself rather than in whatever the last room had open.
   */
  const setActiveRoomId = useCallback((id: string | null) => navigate(dashboardPath(id)), [navigate])

  const setActivity = useCallback(
    (id: ActivityId | null) => navigate(dashboardPath(activeRoomId, id)),
    [navigate, activeRoomId],
  )

  /*
   * Chat and the call are mounted for as long as you are in the room, not for
   * as long as the panel is open — closing the panel must not drop the call or
   * stop messages arriving, it just hides them.
   */
  const chat = useChat(activeRoomId)
  const call = useMeshCall(activeRoomId)

  /*
   * Which face is floating over the screen, by socket id — or 'self'.
   *
   * Held here rather than in the panel because the whole point of it is to
   * outlive the panel: you pop somebody out so you can shut the panel and
   * still see them while a film is on.
   */
  const [poppedOut, setPoppedOut] = useState<string | null>(null)

  /*
   * The floating face has to be a face that is still there.
   *
   * Peers leave, connections drop, the call ends, and the room changes — each
   * of which can strand a window showing a stream that will never produce
   * another frame. Cleared here rather than in each of those paths, so a new
   * way to leave cannot forget to do it.
   */
  const floating = useMemo(() => {
    if (!poppedOut) return null
    if (poppedOut === 'self') {
      return {
        stream: call.localStream,
        name: user?.name ?? 'You',
        personId: user?.id ?? '',
        muted: call.muted,
        cameraOff: call.cameraOff || !call.hasCamera,
        failed: false,
        isSelf: true,
      }
    }
    const peer = call.peers.find((entry) => entry.socketId === poppedOut)
    if (!peer) return null
    return {
      stream: peer.stream,
      name: peer.name,
      personId: peer.userId,
      muted: peer.muted,
      cameraOff: peer.cameraOff,
      failed: peer.failed,
      isSelf: false,
    }
  }, [
    poppedOut,
    call.localStream,
    call.peers,
    call.muted,
    call.cameraOff,
    call.hasCamera,
    user?.name,
    user?.id,
  ])

  useEffect(() => {
    if (poppedOut && (call.status !== 'live' || !floating)) setPoppedOut(null)
  }, [poppedOut, call.status, floating])

  /* Nothing to talk to once you have left. */
  useEffect(() => {
    if (!activeRoomId) setSideOpen(false)
  }, [activeRoomId])

  /*
   * Whether the panel can sit *beside* the room rather than over it.
   *
   * Below this the two do not both fit, and insetting anyway is worse than
   * useless: the right-hand rail was being pushed a full panel-width inward
   * on a screen barely wider than the panel, which put every button on it off
   * the left edge of the phone and on top of the other rail. Over a certain
   * narrowness the only honest layout is an overlay.
   */
  const sideBySide = useMediaQuery('(min-width: 60rem)')
  /* How wide the room panel is, by the viewer's own drag. Narrower only, and
     remembered on this device. */
  const [panelRem, setPanelRem] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('huddle.panelRem'))
      return saved ? Math.min(PANEL_WIDTH_REM, Math.max(PANEL_MIN_REM, saved)) : PANEL_WIDTH_REM
    } catch {
      return PANEL_WIDTH_REM
    }
  })
  const resizePanel = useCallback((rem: number) => {
    setPanelRem(rem)
    try {
      localStorage.setItem('huddle.panelRem', String(Math.round(rem * 4) / 4))
    } catch {
      /* Private mode: it still resizes, it just won't be remembered. */
    }
  }, [])
  const inset = sideOpen && sideBySide ? panelRem : 0
  /* Mirrors MusicDock's own rule for showing itself on the hub. */
  /* On a phone an activity is the whole screen, and its own controls sit at the
     bottom — Mafia's Deal, Wordle's keyboard. The dock floating over them hid
     exactly those, so there it waits on the hub; the music keeps playing. */
  const phone = useMediaQuery('(max-width: 640px)')
  const musicDockShown = musicLoaded && activity !== 'music' && activity !== 'watch' && !fightActive && !leftMusic && !(phone && activity !== null)

  /*
   * Presence follows the room you are *standing in*, not every room you belong
   * to.
   *
   * The socket join is what puts you in the presence map, so subscribing to all
   * of them would mean anyone with the dashboard open counts as being in every
   * shared room at once — and the party around you would fill with people who
   * only had a tab open. Walking in is the signal.
   */
  const presenceRooms = useMemo(() => (activeRoomId ? [activeRoomId] : []), [activeRoomId])

  /**
   * Who is in the room right now, straight from presence.
   *
   * Kept separately from `room.members` on purpose. That list is fetched once
   * when the page loads, so anyone who joins the room afterwards is present but
   * missing from it — and filtering presence through a stale cache is what made
   * two people in the same room see different parties depending on who loaded
   * first. Presence carries names, so it can stand on its own.
   */
  const [roster, setRoster] = useState<Record<string, Present[]>>({})

  const handlePresence = useCallback(
    (roomId: string, present: Present[]) => {
      setRoster((current) => ({ ...current, [roomId]: present }))
      setOnline(
        roomId,
        present.map((person) => person.userId),
      )
    },
    [setOnline],
  )

  /* Resolved, not the raw setting: with nothing saved you still have a
     character, derived from your id, and that is what others must be told. */
  const mine = useMemo(() => (user ? characterFor(user.id, user.avatar) : undefined), [user])
  const myCharacter = mine?.id

  usePresence(presenceRooms, handlePresence, myCharacter)

  /*
   * Every room you belong to, watched read-only, so the list is right before
   * you walk into any of them. Previously these counts came from the one REST
   * fetch on load and went stale the moment anybody moved — which is why a
   * room with someone already in it looked empty until you joined it.
   */
  const watchedRooms = useMemo(() => rooms.map((room) => room.id).sort(), [rooms])
  usePresenceWatch(watchedRooms, handlePresence)

  /* Leaving stops the updates, so the last-known list would otherwise stick
     around and keep showing a live count for a room you walked out of. */
  const lastPresenced = useRef<string | null>(null)
  useEffect(() => {
    const previous = lastPresenced.current
    if (previous && previous !== activeRoomId) {
      setOnline(previous, [])
      setRoster((current) => ({ ...current, [previous]: [] }))
    }
    lastPresenced.current = activeRoomId
  }, [activeRoomId, setOnline])

  /* A fixed single screen. Locking the document is what stops a stray wheel
     event from revealing a strip of page under the hub. */
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const activeRoom = activeRoomId ? rooms.find((room) => room.id === activeRoomId) : undefined

  /* The room vanishing under you — deleted, or membership revoked — should put
     you back in the solo hub rather than leave a dangling id. */
  useEffect(() => {
    if (activeRoomId && !loading && !activeRoom) setActiveRoomId(null)
  }, [activeRoomId, activeRoom, loading, setActiveRoomId])

  const theme = findTheme(preferences.sceneId)

  const visited = activeRoom?.id
  useEffect(() => {
    if (user && visited) noteVisit(user.id, visited)
  }, [user, visited])

  /*
   * Everyone in the room, you included. Only the hub's scene is capped at
   * MAX_ON_STAGE — games, and anything else that needs the real headcount,
   * read this. Capping it here once left a sixth friend out of every game.
   */
  const everyone = useMemo<HubMember[]>(() => {
    if (!user || !mine) return []

    const you: HubMember = {
      id: user.id,
      name: user.name,
      status: 'here',
      owner: activeRoom?.ownerId === user.id,
      you: true,
      character: mine,
    }

    if (!activeRoom) return [you]

    /* Ownership still comes from the room — presence knows who is here, not
       what they are to the room. */
    const others = (roster[activeRoom.id] ?? [])
      .filter((person) => person.userId !== user.id)
      .map<HubMember>((person) => ({
        id: person.userId,
        name: person.name,
        status: 'here',
        owner: activeRoom.ownerId === person.userId,
        you: false,
        /* Their choice, carried on presence. Falls back to the id-derived one
           for anyone on an older client that isn't announcing it. */
        character: characterFor(person.userId, person.characterId),
      }))

    return [you, ...others]
  }, [user, mine, activeRoom, roster])

  /* Every table, tile and queue in here can now find a face from an id. */
  noteAvatars(everyone.map(({ id, character }) => ({ id, avatar: character.avatar })))

  /* Who stands in the scene: the first few, with you in the middle of your
     own party rather than at one end. */
  const party = useMemo<HubMember[]>(() => {
    const [you, ...others] = everyone
    if (!you) return []
    const line = others.slice(0, MAX_ON_STAGE - 1)
    line.splice(Math.floor(line.length / 2), 0, you)
    return line
  }, [everyone])

  /* Watching is a room event, not a private toggle — the hub has to know a
     session is live so it can badge the button and offer the way in. */
  const watch = useWatchPulse(activeRoomId)

  /* Emotes, throwing things and toys — the room's own small fun. */
  const fun = useFun(activeRoomId)
  const others = useMemo(
    () => party.filter((member) => !member.you).map(({ id, name }) => ({ id, name })),
    [party],
  )

  const leftItems: RailItem[] = ACTIVITIES.map((entry) => ({
    key: entry.id,
    label: entry.label,
    hint: entry.id === 'watch' && watch.viewers.length > 0 ? `${watch.viewers.length} watching` : entry.hint,
    icon: entry.icon,
    active: activity === entry.id,
    live: entry.id === 'watch' && watch.viewers.length > 0,
    /* Each page opens out of the control that summoned it. */
    onClick: (from) => {
      if (entry.id === 'music') setMusicOrigin(from ?? null)
      if (entry.id === 'watch') setWatchOrigin(from ?? null)
      if (entry.id === 'games') setGamesOrigin(from ?? null)
      if (entry.id === 'study') setStudyOrigin(from ?? null)
      setActivity(entry.id)
    },
  }))

  const rightItems: RailItem[] = [
    ...(activeRoom
      ? [
          {
            key: 'talk',
            label: 'Chat & call',
            short: 'Chat',
            hint:
              call.othersOnCall > 0
                ? `${call.othersOnCall} on the call`
                : chat.unread > 0
                  ? `${chat.unread} new`
                  : 'Talk to the room',
            icon: MessagesSquare,
            active: sideOpen,
            live: call.othersOnCall > 0 || chat.unread > 0,
            badge: chat.unread,
            onClick: () => setSideOpen((open) => !open),
          } satisfies RailItem,
        ]
      : []),
    ...(activeRoom
      ? [
          {
            key: 'room',
            label: 'This space',
            short: 'Space',
            hint: activeRoom.ownerId === user?.id ? 'Name, privacy, code' : 'Who’s here, the code',
            icon: House,
            onClick: () => setPanel('room'),
          } satisfies RailItem,
        ]
      : []),
    {
      key: 'rooms',
      label: activeRoom ? 'Switch space' : 'Your spaces',
      short: activeRoom ? 'Switch' : 'Rooms',
      hint: activeRoom ? 'Somewhere else' : 'Everywhere you belong',
      icon: Users,
      onClick: () => setPanel('rooms'),
    },
    {
      key: 'settings',
      label: 'Settings',
      hint: 'You, and the light',
      icon: Settings2,
      onClick: () => setPanel('settings'),
    },
    ...(activeRoom
      ? [
          {
            key: 'leave',
            label: 'Leave',
            hint: 'Back home',
            icon: LogOut,
            danger: true,
            /* Leaving clears the activity too — see `setActiveRoomId`. */
            onClick: () => setActiveRoomId(null),
          } satisfies RailItem,
        ]
      : []),
  ]

  /* How much of each side the controls take, so the table is framed between them. */
  const wide = useMediaQuery('(min-width: 1024px)')
  const clear = wide ? 232 : phone ? 12 : 90

  /* While the corridor plays the hub stays mounted but invisible, so the room
     fetch is already in flight by the time it hands off. */
  const revealed = phase !== 'tunnel'

  return (
    <MusicProvider
      roomId={activeRoom?.id ?? null}
      /* A film or fighting game brings its own soundtrack, and someone who closed the dock has
         asked to be left out — both pause this client without touching the
         room, so the queue and everyone else's playback survive. */
      enabled={activity !== 'watch' && !fightActive && !leftMusic}
    >
    {/* Not visible, and not optional: this is the only surface the browser
        extension and this page can both see. See ExtensionBridge. */}
    <ExtensionBridge roomId={activeRoom?.id ?? null} roomName={activeRoom?.name ?? null} />

    <motion.main
      className="fixed inset-0 overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: revealed ? 1 : 0 }}
      transition={{ duration: 0.7, ease: EASE }}
    >
      {!activeRoom && <CovenLoader mood="room" className="absolute inset-0" />}

      {revealed && activeRoom && (
        <>
          <CharacterParty
            members={party}
            tilt={tilt}
            theme={theme}
            clear={clear}
            insetRight={inset}
            /* Every activity opens a stage that covers the hub completely, so
               the party behind it has nothing to draw for. */
            covered={activity !== null}
          />

          {activity === null && <FunLayer events={fun.events} youId={user?.id ?? null} />}
          <div className="pointer-events-none absolute left-4 right-20 top-4 z-30 sm:left-7 sm:top-6">
            <RoomSign room={activeRoom} ink={theme.ink} />
          </div>
          <HubRail items={leftItems} className={cn('absolute inset-x-3 z-20 sm:inset-x-auto sm:bottom-auto sm:left-5 sm:top-[52%] sm:-translate-y-1/2 lg:left-7', musicDockShown ? 'bottom-[10.5rem]' : 'bottom-[5.5rem]')} />
          {(
            /*
             * The right-hand column: the room's dock, centred in whatever room
             * is left, with the pet standing underneath at the bottom. One
             * flex column, so the two can never overlap at any screen size —
             * and it rises clear of the music dock whenever that is showing.
             */
            <div
              /* Too short to stack (a phone held sideways): side by side instead, still apart. */
              /*
               * On a phone the pet stands just above the Voice / Fun row (and
               * above the music dock too, when it shows), so the row keeps the
               * full width; on wider screens it stands on the ground beside them.
               */
              className={cn(
                'pointer-events-none absolute top-16 z-30 flex flex-col items-end gap-3 transition-[right,bottom,padding] duration-500 ease-glass sm:bottom-4 sm:top-20 [@media(max-height:520px)]:top-4 [@media(max-height:520px)]:flex-row',
                musicDockShown ? 'bottom-[16rem] sm:pb-[4.75rem]' : 'bottom-[11rem]',
              )}
              style={{ right: `calc(${inset}rem + 0.75rem)` }}
            >
              <div className="flex min-h-0 flex-1 items-start sm:items-center">
                <HubDock items={rightItems} />
              </div>
              <PetCorner
                key={activeRoom.id}
                roomId={activeRoom.id}
                selfId={user?.id}
                activity={activity}
                messages={chat.messages}
                onCall={call.status === 'live'}
                onSuggest={(action) => (action === 'call' ? setSideOpen(true) : setActivity(action))}
              />
            </div>
          )}

          {/*
            Everything along the bottom of the room, in one column against the
            left edge.
            
            It used to centre itself across the whole width while the music dock
            pinned itself to the right, and the two had no idea about each
            other — so the moment a track was on, the dock grew leftward into
            the middle and sat on top of the room code. Anchored to opposite
            edges they cannot reach each other at any width, which is a
            property of the layout rather than a number that has to be kept
            in step. The notice stacks above rather than beside, so it cannot
            collide with the chip either.
          */}
          <div
            className={cn(
              'pointer-events-none absolute left-0 right-0 z-20 flex flex-col items-start gap-2.5 px-4 transition-[right,bottom] duration-500 ease-glass sm:right-[var(--hub-bar-right)] sm:px-6 [@media(max-height:520px)]:pl-24',
              /* On a phone the music dock spans the bottom; stand on top of it rather than under it. */
              musicDockShown ? 'bottom-24 sm:bottom-6' : 'bottom-6',
            )}
            /*
             * Stops short of both the panel and the dock's corner.
             * 
             * Capping its own width was not enough on its own: as the window
             * narrows, the space between the two edges shrinks faster than any
             * fixed cap, so the two zones still met somewhere around a
             * thousand pixels. Ending the box where the dock's territory
             * begins means the gap is held open by the layout at every width,
             * and the chip inside truncates instead of running underneath.
             */
            /* …and, from small tablets up, never under the right-hand column where the pet stands. */
            style={{ ['--hub-bar-right' as string]: `calc(${inset}rem + max(min(23rem, 34%), 13.5rem))` }}
          >
            {error && (
              <p role="alert" className="max-w-xs rounded-card bg-rose px-4 py-3 text-[0.92rem] font-medium text-ink">
                {error}
              </p>
            )}

            {activeRoom && (
              /* One line, never two. Wrapping made this cluster tall enough
                 to reach up into the band the nameplates sit in, and two
                 things that are each correctly placed still collide if they
                 are allowed to grow into each other. The chip truncates
                 instead, which is the one of the two that can afford to. */
              <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-2.5">
                <VoiceButton call={call} />
                <FunDock
                  others={others}
                  events={fun.events}
                  youId={user?.id ?? null}
                  enabled={activity === null}
                  onEmote={fun.emote}
                  onThrow={fun.throwAt}
                  onToy={fun.play}
                />
              </div>
            )}
          </div>
        </>
      )}

      <AnimatePresence>
        {revealed && call.invite && !sideOpen && (
          <CallInvite
            key="call-invite"
            name={call.invite.name}
            onJoin={() => {
              setSideOpen(true)
              call.dismissInvite()
              void call.join()
            }}
            onDismiss={call.dismissInvite}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {revealed && watch.invite && activity !== 'watch' && (
          <WatchInvite
            key="watch-invite"
            name={watch.invite.name}
            onJoin={() => {
              /* No button to grow out of here — the toast isn't one. */
              setWatchOrigin(null)
              setActivity('watch')
              watch.dismiss()
            }}
            onDismiss={watch.dismiss}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activity === 'watch' && activeRoom && (
          <WatchStage
            key="watch"
            origin={watchOrigin}
            roomId={activeRoom.id}
            selfId={user?.id}
            onClose={() => setActivity(null)}
            insetRight={inset}
            panelOpen={sideOpen}
            unread={chat.unread}
            onTogglePanel={() => setSideOpen((open) => !open)}
          />
        )}

        {activity === 'music' && activeRoom && (
          /*
           * Bounded, because this screen drives a third-party player whose
           * failures arrive as un-stacked cross-origin errors. Without this a
           * bad video takes the hub down with it and leaves a black page.
           */
          <ErrorBoundary
            key="music"
            resetKey={activeRoom.id}
            fallback={(_error, reset) => (
              <StageFailed
                title="The music page hit a problem"
                onRetry={reset}
                onClose={() => setActivity(null)}
              />
            )}
          >
            <MusicStage
              origin={musicOrigin}
              selfId={user?.id}
              onClose={() => setActivity(null)}
              insetRight={inset}
              panelOpen={sideOpen}
              unread={chat.unread}
              onTogglePanel={() => setSideOpen((open) => !open)}
            />
          </ErrorBoundary>
        )}

        {activity === 'games' && activeRoom && (
          /*
           * Bounded like the others: this one runs a physics loop and a WebGL
           * canvas, and a throw inside `useFrame` would otherwise take the hub
           * down with it rather than just the game.
           */
          <ErrorBoundary
            key="games"
            resetKey={activeRoom.id}
            fallback={(_error, reset) => (
              <StageFailed
                title="The game hit a problem"
                onRetry={reset}
                onClose={() => setActivity(null)}
              />
            )}
          >
            <GamesStage
              initialGame={params.get('game')}
              onFightActive={setFightActive}
              roomId={activeRoom.id}
              selfId={user?.id}
              members={everyone.map((member) => ({
                id: member.id,
                name: member.name,
                you: member.you,
                character: member.character,
              }))}
              call={call}
              origin={gamesOrigin}
              onClose={() => setActivity(null)}
              insetRight={inset}
              panelOpen={sideOpen}
              unread={chat.unread}
              onTogglePanel={() => setSideOpen((open) => !open)}
            />
          </ErrorBoundary>
        )}

        {activity === 'study' && activeRoom && (
          <ErrorBoundary
            key="study"
            resetKey={activeRoom.id}
            fallback={(_error, reset) => (
              <StageFailed
                title="The study page hit a problem"
                onRetry={reset}
                onClose={() => setActivity(null)}
              />
            )}
          >
            <StudyStage
              roomId={activeRoom.id}
              selfId={user?.id}
              origin={studyOrigin}
              onClose={() => setActivity(null)}
              insetRight={inset}
              panelOpen={sideOpen}
              unread={chat.unread}
              onTogglePanel={() => setSideOpen((open) => !open)}
            />
          </ErrorBoundary>
        )}

        {/* Anything not yet built says so rather than miming. */}
        {activity &&
          activity !== 'watch' &&
          activity !== 'music' &&
          activity !== 'games' &&
          activity !== 'study' && (
          <ActivityStage id={activity} onClose={() => setActivity(null)} />
        )}
      </AnimatePresence>

      {/*
        The music keeps going when you leave its page — that is the point of
        it living above this screen. Hidden while the record view is open (it
        is the same session, full size) and while a film is on, which pauses
        the music outright rather than layering two soundtracks.
      */}
      <MusicLoaded onChange={setMusicLoaded} />
      {activeRoom && (
        <MusicDock
          visible={activity !== 'music' && activity !== 'watch' && !fightActive && !leftMusic && !(phone && activity !== null)}
          onOpen={(from) => {
            setMusicOrigin(from ?? null)
            setActivity('music')
          }}
          onLeave={() => setLeftMusic(true)}
          insetRight={inset}
        />
      )}

      <AnimatePresence>
        {sideOpen && activeRoom && (
          <RoomPanel
            key="room-panel"
            chat={chat}
            call={call}
            poppedOut={poppedOut}
            onPopOut={(who) => setPoppedOut((current) => (current === who ? null : who))}
            selfId={user?.id}
            selfName={user?.name ?? 'You'}
            owner={!!user && activeRoom?.ownerId === user.id}
            onClose={() => setSideOpen(false)}
            width={sideBySide ? panelRem : PANEL_WIDTH_REM}
            onWidthChange={sideBySide ? resizePanel : undefined}
          />
        )}
      </AnimatePresence>

      {/* Everyone's voice, for as long as you're on the call — whatever panel or activity is open. */}
      {call.status === 'live' && <CallAudio peers={call.peers} />}

      {call.status === 'live' && floating && (
        <FloatingCall
          watchRoomId={activity === 'watch' ? activeRoomId : null}
          stream={floating.stream}
          name={floating.name}
          personId={floating.personId}
          muted={floating.muted}
          cameraOff={floating.cameraOff}
          failed={floating.failed}
          isSelf={floating.isSelf}
          onClose={() => setPoppedOut(null)}
        />
      )}

      <AnimatePresence>
        {panel === 'rooms' && (
          <HubDrawer
            key="rooms"
            title="Your spaces"
            subtitle="Walk into one and you’ll be at its table."
            onClose={() => setPanel(null)}
          >
            {loading ? (
              <CovenLoader tone="lamp" line="Fetching your spaces…" />
            ) : (
              <RoomList
                rooms={rooms}
                activeRoomId={activeRoom?.id}
                onWalkIn={(room) => {
                  setActiveRoomId(room.id)
                  setPanel(null)
                }}
                onJoin={async (code) => {
                  const room = await join(code)
                  /* Straight in — you typed a code to be somewhere, not to add
                     a row to a list. */
                  setActiveRoomId(room.id)
                  setPanel(null)
                  return room
                }}
              />
            )}
          </HubDrawer>
        )}

        {panel === 'room' && activeRoom && (
          <HubDrawer
            key="room"
            title="This space"
            subtitle={activeRoom.ownerId === user?.id ? 'Everyone in it sees what you change.' : 'What it is, and who’s in it.'}
            onClose={() => setPanel(null)}
          >
            <RoomSettings room={activeRoom} selfId={user?.id} onSave={(changes) => updateRoom(activeRoom.id, changes)} />
          </HubDrawer>
        )}

        {panel === 'settings' && mine && (
          <HubDrawer
            key="settings"
            title="Settings"
            subtitle="Yours, not the space’s."
            onClose={() => setPanel(null)}
          >
            <HubSettings
              preferences={preferences}
              onChange={update}
              character={mine}
            />
          </HubDrawer>
        )}
      </AnimatePresence>
    </motion.main>
    </MusicProvider>
  )
}
