import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { CovenLoader } from '@/components/mobius/Mobius'
import { useMusic } from '@/features/music/MusicContext'
import { MusicDock } from '@/features/music/MusicDock'
import { MusicProvider } from '@/features/music/MusicProvider'
import { MusicSeatContext, spaceHeard, type Seat } from '@/features/music/musicSeat'
import { flood } from '@/features/play/Curtain'
import { CLUB, dashboardPath } from '@/lib/routes'

/**
 * The player, above every signed-in page.
 *
 * It used to belong to the space's own page, so going to change how you look
 * took the song down with it. Here the same player carries on across the two,
 * without so much as a gap. Anywhere else really is leaving, and stops it.
 */
export function MusicRoom() {
  const { pathname, state } = useLocation()
  const heard = spaceHeard(pathname, (state as { from?: unknown } | null)?.from, CLUB.card)
  const [seat, setSeat] = useState<Seat | null>(null)
  const [left, setLeft] = useState(false)
  const sit = useCallback((next: Seat) => setSeat(next), [])
  /* Left for good, not just to the mirror and back. */
  useEffect(() => {
    if (heard) return
    setSeat(null)
    setLeft(false)
  }, [heard])

  const away = pathname === CLUB.card
  /* Refreshed on the mirror page, the space hasn't had a chance to say anything, so take it as read. */
  const here = seat && seat.roomId === heard ? seat : away && heard ? { roomId: heard, enabled: true, onCall: '' } : null
  const value = useMemo(() => ({ sit, left, setLeft }), [sit, left])
  return (
    <MusicSeatContext.Provider value={value}>
      <MusicProvider roomId={here?.roomId ?? null} enabled={!!here?.enabled && !left} onCall={away ? '' : here?.onCall ?? ''}>
        {/* Its own, so a page still arriving never hides the player with it. */}
        <Suspense fallback={<CovenLoader screen mood={heard && !away ? 'room' : 'app'} />}>
          <Outlet />
        </Suspense>
        {here && <Away away={away} roomId={here.roomId} left={left} onLeave={() => setLeft(true)} />}
      </MusicProvider>
    </MusicSeatContext.Provider>
  )
}

/** The small player, on the page where you change how you look. */
function Away({ away, roomId, left, onLeave }: { away: boolean; roomId: string; left: boolean; onLeave: () => void }) {
  const navigate = useNavigate()
  const { snapshot, send, singalong } = useMusic()
  const { singing, toggleSinging } = singalong
  /* Nobody should be singing to the room from a page that doesn't show it. */
  useEffect(() => { if (away && singing) toggleSinging() }, [away, singing, toggleSinging])
  /* The queue is only announced to people standing in the space, so ask for it here, and again on the way back. */
  const song = away ? snapshot?.track?.id : null
  useEffect(() => { send('music:sync-request') }, [away, song, send])
  return <MusicDock visible={away && !left} onOpen={() => flood(() => navigate(dashboardPath(roomId, 'music')))} onLeave={onLeave} />
}
