import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { dashboardPath } from '@/lib/routes'

import { useMediaQuery } from '@/hooks/useMediaQuery'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@/features/auth/AuthContext'
import { ACTIVITIES, type ActivityId } from '@/features/dashboard/hub/activities'
import { Table, type HubMember } from '@/features/space/Table'
import { FunLayer } from '@/features/fun/FunLayer'
import { PetCorner } from '@/features/pet/PetCorner'
import { useFun } from '@/features/fun/useFun'
import { MusicLoaded } from '@/features/dashboard/hub/useMusicLoaded'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { StageFailed } from '@/features/dashboard/hub/StageFailed'
import { SideDeck } from '@/features/music/SideDeck'
import { MusicDock } from '@/features/music/MusicDock'
import { useMusicSeat } from '@/features/music/musicSeat'
import { MusicStage } from '@/features/music/MusicStage'
import { RoomPanel, PANEL_MIN_REM, PANEL_WIDTH_REM } from '@/features/room-panel/RoomPanel'
import { useChat } from '@/features/room-panel/useChat'
import { CallAudio } from '@/features/room-panel/CallAudio'
import { FloatingCall } from '@/features/room-panel/FloatingCall'
import { ExtensionBridge } from '@/features/watch/ExtensionBridge'
import { useMeshCall } from '@/features/room-panel/useMeshCall'
import { useWatchPulse } from '@/features/watch/useWatchPulse'
import { Invitation, Invitations } from '@/features/space/Invitation'
import { GamesStage } from '@/features/games/GamesStage'
import { StudyStage } from '@/features/study/StudyStage'
import { WatchStage } from '@/features/watch/WatchStage'
import { CovenLoader } from '@/components/mobius/Mobius'
import { noteLooks } from '@/features/people/Face'
import { noteVisit } from '@/features/club/visits'
import { AboutSpace } from '@/features/space/AboutSpace'
import { useDoor } from '@/features/space/useDoor'
import { SpaceDock } from '@/features/space/SpaceDock'
import { flood } from '@/features/play/Curtain'
import { usePresence, type Present } from '@/features/rooms/usePresence'
import { usePresenceWatch } from '@/features/rooms/usePresenceWatch'
import { useRooms } from '@/features/rooms/useRooms'
import { characterFor } from '@/lib/characters'
import { cn } from '@/lib/utils'


/** How wide the record player beside the table is, in rem. */
const DECK_REM = 18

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
  const { rooms, loading, error, update: updateRoom, setOnline } = useRooms()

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
  const [about, setAbout] = useState(false)
  const [petOpen, setPetOpen] = useState(false)
  const [petName, setPetName] = useState<string | null>(null)
  /*
   * The chat and the call, down the right. Until you say otherwise they're open
   * at the table when there's room for them, and shut while something is on.
   * Shutting them at the table is remembered on this device.
   */
  const [side, setSide] = useState<boolean | null>(null)
  const [sideShut, setSideShut] = useState(() => {
    try {
      return localStorage.getItem('coven.sideShut') === '1'
    } catch {
      return false
    }
  })
  const spacious = useMediaQuery('(min-width: 78rem)')
  const activeRoomId = roomId ?? null
  /* Validated rather than cast — the address is user-editable, and an
     unknown id would otherwise be handed straight to `findActivity`. */
  const activity = ACTIVITIES.some((entry) => entry.id === activityParam)
    ? (activityParam as ActivityId)
    : null
  const sideOpen = side ?? (activity === null && spacious && !sideShut)
  const setSideOpen = useCallback((open: boolean) => setSide(open), [])
  const toggleSide = () => {
    setSide(!sideOpen)
    if (activity !== null || !spacious) return
    setSideShut(sideOpen)
    try {
      localStorage.setItem('coven.sideShut', sideOpen ? '1' : '0')
    } catch {
      /* Not remembered past this visit. */
    }
  }

  /*
   * Whether you have stepped out of the room's listening session.
   *
   * Personal, and not the room's business: leaving closes your own socket
   * session and stops your audio, while everyone else carries on. Opening
   * Listen again clears it and rejoins wherever the room has reached.
   */
  const { sit, left: leftMusic, setLeft: setLeftMusic } = useMusicSeat()
  const [fightActive, setFightActive] = useState(false)
  /* Whether a song is loaded, reported from inside the music session. */
  const [musicLoaded, setMusicLoaded] = useState(false)
  useEffect(() => {
    if (activity === 'music') setLeftMusic(false)
  }, [activity, setLeftMusic])

  /*
   * Entering, switching, or leaving a room — one navigation.
   *
   * An activity only means something inside a room, so arriving in one starts
   * you in the room itself rather than in whatever the last room had open.
   */
  const setActiveRoomId = useCallback((id: string | null) => navigate(dashboardPath(id)), [navigate])

  const setActivity = useCallback(
    (id: ActivityId | null) => flood(() => navigate(dashboardPath(activeRoomId, id))),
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
   * Whether faces float when nobody has been popped out by hand. Left alone
   * they do on Watch and Listen, where the panel is usually shut and the thing
   * you came for has no people in it. Asking for them, or closing them, holds
   * everywhere until the call ends.
   */
  const [faces, setFaces] = useState<boolean | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const onCall = call.status === 'live'
  useEffect(() => {
    if (!onCall) return
    return () => {
      setFaces(null)
      setPicked(null)
    }
  }, [onCall])
  const facesOn = onCall && (faces ?? ((activity === 'watch' || activity === 'music') && !sideOpen))
  /* Whoever you chose, or else whoever can be seen, or else whoever is there. */
  const nextFace = call.peers.find((peer) => peer.socketId === picked) ?? call.peers.find((peer) => !peer.cameraOff && !peer.failed) ?? call.peers[0]
  const floatingId = poppedOut ?? (facesOn ? (picked === 'self' ? 'self' : nextFace?.socketId ?? (faces ? 'self' : null)) : null)
  const showFace = (who: string) => (poppedOut ? setPoppedOut(who) : setPicked(who))
  const hideFaces = () => {
    setPoppedOut(null)
    setFaces(false)
  }
  /* The panel is where it says why a call couldn't start. Without it, the key on the dock seems dead. */
  const callFailed = call.status === 'denied' || call.status === 'unsupported' || call.status === 'full'
  useEffect(() => {
    if (callFailed) setSideOpen(true)
  }, [callFailed, setSideOpen])
  const toggleFaces = () => {
    if (floatingId) return hideFaces()
    setFaces(true)
    if (!onCall) void call.join()
  }

  /*
   * The floating face has to be a face that is still there.
   *
   * Peers leave, connections drop, the call ends, and the room changes — each
   * of which can strand a window showing a stream that will never produce
   * another frame. Cleared here rather than in each of those paths, so a new
   * way to leave cannot forget to do it.
   */
  const floating = useMemo(() => {
    if (!floatingId) return null
    if (floatingId === 'self') {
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
    const peer = call.peers.find((entry) => entry.socketId === floatingId)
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
    floatingId,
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
    if (!activeRoomId) setSide(null)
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
  /* Room for the record player down the left of the table. Below this it's the small one over the dock. */
  const roomy = useMediaQuery('(min-width: 64rem)')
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

  const visited = activeRoom?.id
  useEffect(() => {
    if (user && visited) noteVisit(user.id, visited)
  }, [user, visited])

  /*
   * Everyone in the room, you included. Never capped here: games need the real
   * headcount, and a cap once left a sixth friend out of every one.
   */
  const everyone = useMemo<HubMember[]>(() => {
    if (!user || !mine) return []

    const you: HubMember = {
      id: user.id,
      name: user.name,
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
        owner: activeRoom.ownerId === person.userId,
        you: false,
        /* Their choice, carried on presence. Falls back to the id-derived one
           for anyone on an older client that isn't announcing it. */
        character: characterFor(person.userId, person.characterId),
      }))

    return [you, ...others]
  }, [user, mine, activeRoom, roster])

  /* Every table, tile and queue in here can now find a face from an id. */
  noteLooks(everyone.map(({ id, character }) => ({ id, look: character.look })))

  /* Watching is a room event, not a private toggle — the hub has to know a
     session is live so it can badge the button and offer the way in. */
  const watch = useWatchPulse(activeRoomId)

  /* Emotes, throwing things and toys — the room's own small fun. */
  const fun = useFun(activeRoomId)

  const door = useDoor(activeRoom, user?.id, everyone.length, updateRoom)
  const calling = call.peers.filter((peer) => peer.stream).map((peer) => peer.socketId).join(' ')

  /* The player itself is above this page (see MusicRoom), so it's told what's going on here.
     A film or a fight brings its own soundtrack, and pauses this client without touching the
     room, so the queue and everyone else's playback survive. */
  const seated = activeRoom?.id
  const musicOn = activity !== 'watch' && !fightActive
  useLayoutEffect(() => {
    if (seated) sit({ roomId: seated, enabled: musicOn, onCall: calling })
  }, [seated, musicOn, calling, sit])

  const phone = useMediaQuery('(max-width: 899px)')
  /* The music goes on when you leave its page. Not on a phone in an activity,
     where the screen is the activity's and its own controls sit where this would. */
  const musicDockShown = musicLoaded && activity !== 'music' && activity !== 'watch' && !fightActive && !leftMusic && !(phone && activity !== null) && !(roomy && activity === null)

  if (!activeRoom) return <CovenLoader screen mood="room" />

  const go = (next: ActivityId | null) => (next === activity ? undefined : setActivity(next))
  const stage = {
    roomId: activeRoom.id,
    selfId: user?.id,
    onClose: () => go(null),
    insetRight: inset,
    panelOpen: sideOpen,
    unread: chat.unread,
    onTogglePanel: toggleSide,
  }
  const guarded = (key: ActivityId, title: string, node: ReactNode) =>
    activity === key && (
      <ErrorBoundary key={key} resetKey={activeRoom.id} fallback={(_error, reset) => <StageFailed title={title} onRetry={reset} onClose={() => go(null)} />}>
        {node}
      </ErrorBoundary>
    )

  return (
    <>
    {/* Not visible, and not optional: this is the only surface the browser
        extension and this page can both see. See ExtensionBridge. */}
    <ExtensionBridge roomId={activeRoom.id} roomName={activeRoom.name} />

    <main className="fixed inset-x-0 bottom-0 top-0 overflow-hidden">
      <Table
        room={activeRoom}
        rooms={rooms}
        people={everyone}
        watching={watch.viewers}
        door={door}
        onGo={go}
        onAbout={() => setAbout(true)}
        onPet={() => setPetOpen(true)}
        petName={petName}
        covered={activity !== null}
        insetLeft={roomy ? DECK_REM + 1 : 0}
        insetRight={inset}
        insetFoot={petName && !roomy ? 9.6 : 0}
        roomy={roomy}
        fun={fun}
        youId={user?.id ?? null}
        error={error ?? door.problem}
      />
      {activity === null && <FunLayer events={fun.events} youId={user?.id ?? null} />}

      {roomy && activity === null && (
        <div className="absolute left-4 top-4 z-20" style={{ width: `${DECK_REM}rem` }}>
          <SideDeck out={leftMusic} onOpen={() => go('music')} onLeave={() => setLeftMusic(true)} onReturn={() => setLeftMusic(false)} />
        </div>
      )}

      {/* Under the record player where there is one, so the right is all chat. */}
      <div className={cn('pointer-events-none absolute z-20 flex transition-[right,bottom] duration-350', roomy ? 'left-4 justify-center' : '', musicDockShown ? 'bottom-[calc(var(--tabs)+5.5rem)]' : 'bottom-(--tabs)')} style={roomy ? { width: `${DECK_REM}rem` } : { right: `calc(${inset}rem + 1rem)` }}>
        <PetCorner
          side={roomy ? 'left' : 'right'}
          key={activeRoom.id}
          roomId={activeRoom.id}
          selfId={user?.id}
          activity={activity}
          messages={chat.messages}
          onCall={call.status === 'live'}
          onSuggest={(action) => (action === 'call' ? setSideOpen(true) : setActivity(action))}
          open={petOpen}
          onOpen={setPetOpen}
          onName={setPetName}
        />
      </div>
    </main>

    {/* Each is walled off, so one that fails takes itself down and not the room. */}
    {guarded('watch', 'The film ran into a problem', <WatchStage {...stage} />)}
    {guarded('music', 'The music ran into a problem', <MusicStage {...stage} />)}
    {guarded('study', 'Study ran into a problem', <StudyStage {...stage} />)}
    {guarded('games', 'The game ran into a problem',
      <GamesStage
        {...stage}
        initialGame={params.get('game')}
        onFightActive={setFightActive}
        members={everyone.map((member) => ({ id: member.id, name: member.name, you: member.you, character: member.character }))}
        call={call}
      />,
    )}

    <Invitations inset={inset}>
      {call.invite && !sideOpen && (
        <Invitation
          key="call-invite"
          what="wants to talk."
          name={call.invite.name}
          onJoin={() => {
            setSideOpen(true)
            call.dismissInvite()
            void call.join()
          }}
          onDismiss={call.dismissInvite}
        />
      )}
      {watch.invite && activity !== 'watch' && (
        <Invitation
          key="watch-invite"
          what="put something on."
          name={watch.invite.name}
          onJoin={() => {
            go('watch')
            watch.dismiss()
          }}
          onDismiss={watch.dismiss}
        />
      )}
    </Invitations>

    <MusicLoaded onChange={setMusicLoaded} />
    <MusicDock visible={musicDockShown} onOpen={() => go('music')} onLeave={() => setLeftMusic(true)} insetRight={inset} />

    <AnimatePresence>
      {sideOpen && (
        <RoomPanel
          key="room-panel"
          chat={chat}
          call={call}
          poppedOut={floatingId}
          onPopOut={(who) => setPoppedOut((current) => (current === who ? null : who))}
          selfId={user?.id}
          selfName={user?.name ?? 'You'}
          owner={!!user && activeRoom.ownerId === user.id}
          width={sideBySide ? panelRem : PANEL_WIDTH_REM}
          onWidthChange={sideBySide ? resizePanel : undefined}
        />
      )}
    </AnimatePresence>

    {/* Everyone's voice, for as long as you're on the call, whatever is open. */}
    {call.status === 'live' && <CallAudio peers={call.peers} selfId={user?.id} />}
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
        inset={inset}
        camera={{ on: call.hasCamera && !call.cameraOff, error: call.error, toggle: () => void call.toggleCamera() }}
        onNext={call.peers.length > 0 ? () => {
          const everyFace = [...call.peers.map((peer) => peer.socketId), 'self']
          showFace(everyFace[(everyFace.indexOf(floatingId ?? '') + 1) % everyFace.length]!)
        } : undefined}
        onClose={hideFaces}
      />
    )}

    <SpaceDock
      room={activeRoom}
      rooms={rooms}
      door={door}
      activity={activity}
      live={{ watch: watch.viewers.length > 0, music: musicLoaded }}
      onGo={go}
      call={call}
      facesOn={!!floating}
      onFaces={toggleFaces}
      talkOpen={sideOpen}
      unread={chat.unread}
      onTalk={toggleSide}
      onAbout={() => setAbout(true)}
      onPet={() => setPetOpen(true)}
      petName={petName}
      inset={inset}
    />

    <AboutSpace open={about} onClose={() => setAbout(false)} room={activeRoom} selfId={user?.id} onSave={(changes) => updateRoom(activeRoom.id, changes)} />
    </>
  )
}
