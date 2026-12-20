import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { dashboardPath, inviteLink } from '@/lib/routes'

import { useMediaQuery } from '@/hooks/useMediaQuery'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@/features/auth/AuthContext'
import { ACTIVITIES, type ActivityId } from '@/features/dashboard/hub/activities'
import { CharacterParty, type HubMember } from '@/features/dashboard/hub/CharacterParty'
import { FunDock } from '@/features/fun/FunDock'
import { FunLayer } from '@/features/fun/FunLayer'
import { PetCorner } from '@/features/pet/PetCorner'
import { useFun } from '@/features/fun/useFun'
import { MusicLoaded } from '@/features/dashboard/hub/useMusicLoaded'
import { findTheme } from '@/features/dashboard/hub/themes'
import { usePreferences } from '@/features/dashboard/hub/usePreferences'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { StageFailed } from '@/features/dashboard/hub/StageFailed'
import { MusicDock } from '@/features/music/MusicDock'
import { MusicProvider } from '@/features/music/MusicProvider'
import { MusicStage } from '@/features/music/MusicStage'
import { RoomPanel, PANEL_MIN_REM, PANEL_WIDTH_REM } from '@/features/room-panel/RoomPanel'
import { useChat } from '@/features/room-panel/useChat'
import { CallAudio } from '@/features/room-panel/CallAudio'
import { FloatingCall } from '@/features/room-panel/FloatingCall'
import { ExtensionBridge } from '@/features/watch/ExtensionBridge'
import { useMeshCall } from '@/features/room-panel/useMeshCall'
import { useWatchPulse } from '@/features/watch/useWatchPulse'
import { Invitation } from '@/features/space/Invitation'
import { GamesStage } from '@/features/games/GamesStage'
import { StudyStage } from '@/features/study/StudyStage'
import { WatchStage } from '@/features/watch/WatchStage'
import { CovenLoader } from '@/components/mobius/Mobius'
import { noteAvatars } from '@/features/avatar/known'
import { noteVisit } from '@/features/club/visits'
import { SpaceBar, type SpacePanel } from '@/features/space/SpaceBar'
import { SpaceSheets } from '@/features/space/SpaceSheets'
import { usePresence, type Present } from '@/features/rooms/usePresence'
import { usePresenceWatch } from '@/features/rooms/usePresenceWatch'
import { useRooms } from '@/features/rooms/useRooms'
import { usePointerTilt } from '@/hooks/usePointerTilt'
import { characterFor } from '@/lib/characters'
import { cn } from '@/lib/utils'


/** How many people stand in the scene before the rest are only a count. */
const MAX_ON_STAGE = 6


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
  const [panel, setPanel] = useState<SpacePanel | null>(null)
  const [sideOpen, setSideOpen] = useState(false)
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

  /* Who stands in the scene: the first few, with you first, so you take the
     seat that faces out. */
  const party = useMemo<HubMember[]>(() => {
    const [you, ...others] = everyone
    if (!you) return []
    return [you, ...others.slice(0, MAX_ON_STAGE - 1)]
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

  const phone = useMediaQuery('(max-width: 899px)')
  /* The music goes on when you leave its page. Not on a phone in an activity,
     where the screen is the activity's and its own controls sit where this would. */
  const musicDockShown = musicLoaded && activity !== 'music' && activity !== 'watch' && !fightActive && !leftMusic && !(phone && activity !== null)

  if (!activeRoom) return <CovenLoader screen mood="room" />

  const go = (next: ActivityId | null) => setActivity(next)
  const stage = {
    roomId: activeRoom.id,
    selfId: user?.id,
    onClose: () => go(null),
    insetRight: inset,
    panelOpen: sideOpen,
    unread: chat.unread,
    onTogglePanel: () => setSideOpen((open) => !open),
  }
  const guarded = (key: ActivityId, title: string, node: ReactNode) =>
    activity === key && (
      <ErrorBoundary key={key} resetKey={activeRoom.id} fallback={(_error, reset) => <StageFailed title={title} onRetry={reset} onClose={() => go(null)} />}>
        {node}
      </ErrorBoundary>
    )

  return (
    <MusicProvider
      roomId={activeRoom.id}
      /* A film or a fight brings its own soundtrack, and someone who closed the
         dock has asked to be left out. Both pause this client without touching
         the room, so the queue and everyone else's playback survive. */
      enabled={activity !== 'watch' && !fightActive && !leftMusic}
    >
    {/* Not visible, and not optional: this is the only surface the browser
        extension and this page can both see. See ExtensionBridge. */}
    <ExtensionBridge roomId={activeRoom.id} roomName={activeRoom.name} />

    <SpaceBar
      room={activeRoom}
      people={everyone}
      activity={activity}
      live={{ watch: watch.viewers.length > 0, music: musicLoaded }}
      onGo={go}
      call={call}
      talkOpen={sideOpen}
      unread={chat.unread}
      onTalk={() => setSideOpen((open) => !open)}
      onPanel={setPanel}
      onLeave={() => setActiveRoomId(null)}
    />

    <main className="fixed inset-x-0 bottom-(--tabs) top-(--bar) overflow-hidden">
      <CharacterParty members={party} tilt={tilt} theme={theme} insetRight={inset} covered={activity !== null} />
      {activity === null && <FunLayer events={fun.events} youId={user?.id ?? null} />}

      {everyone.length === 1 && activity === null && (
        <div className="pointer-events-none absolute inset-x-0 top-6 z-20 flex justify-center px-4" style={{ paddingRight: `calc(${inset}rem + 1rem)` }}>
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-[1.4rem] border-[1.5px] border-press bg-card py-2 pl-5 pr-2 text-press">
            <span className="font-medium">Just you so far.</span>
            <InviteButton code={activeRoom.slug} />
          </div>
        </div>
      )}

      <div className={cn('pointer-events-none absolute left-4 z-20 flex items-end gap-2.5 transition-[bottom] duration-350 sm:left-6', musicDockShown && phone ? 'bottom-24' : 'bottom-4')}>
        <FunDock others={others} events={fun.events} youId={user?.id ?? null} enabled={activity === null} onEmote={fun.emote} onThrow={fun.throwAt} onToy={fun.play} />
        {error && <p role="alert" className="pointer-events-auto max-w-xs rounded-[0.9rem] border-[1.5px] border-signal-bright bg-card px-4 py-3 font-medium text-signal-bright">{error}</p>}
      </div>
      <div className={cn('pointer-events-none absolute z-20 transition-[right,bottom] duration-350', phone ? (musicDockShown ? 'bottom-42' : 'bottom-20') : musicDockShown ? 'bottom-24' : 'bottom-4')} style={{ right: `calc(${inset}rem + 1rem)` }}>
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

      <AnimatePresence>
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
      </AnimatePresence>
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

    <MusicLoaded onChange={setMusicLoaded} />
    <MusicDock visible={musicDockShown} onOpen={() => go('music')} onLeave={() => setLeftMusic(true)} insetRight={inset} />

    <AnimatePresence>
      {sideOpen && (
        <RoomPanel
          key="room-panel"
          chat={chat}
          call={call}
          poppedOut={poppedOut}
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

    <SpaceSheets
      panel={panel}
      onClose={() => setPanel(null)}
      room={activeRoom}
      rooms={rooms}
      loading={loading}
      selfId={user?.id}
      onSave={(changes) => updateRoom(activeRoom.id, changes)}
      onWalkIn={(room) => {
        setActiveRoomId(room.id)
        setPanel(null)
      }}
      onJoin={async (code) => {
        const room = await join(code)
        /* Straight in: you typed a code to be somewhere, not to add a row to a list. */
        setActiveRoomId(room.id)
        setPanel(null)
        return room
      }}
      preferences={preferences}
      onPreferences={update}
    />
    </MusicProvider>
  )
}

function InviteButton({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(inviteLink(code)).then(() => setState('copied'), () => setState('failed'))}
      className="btn btn-small btn-blue"
    >
      {state === 'copied' ? 'Link copied' : state === 'failed' ? `The code is ${code}` : 'Copy an invite link'}
    </button>
  )
}
