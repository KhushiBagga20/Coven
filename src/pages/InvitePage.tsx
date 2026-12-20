import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { CovenLoader } from '@/components/mobius/Mobius'
import { joinRoomByCode } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'

/** Where an invite link lands. Holding the link is the permission, so it just lets you in. */
export function InvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    joinRoomByCode(code)
      .then((room) => live && navigate(dashboardPath(room.id), { replace: true }))
      .catch((cause: unknown) => live && setError(cause instanceof Error ? cause.message : 'That link didn’t work'))
    return () => {
      live = false
    }
  }, [code, navigate])

  if (!error) return <CovenLoader screen mood="room" line="Showing you in…" />
  return (
    <main className="day grid min-h-svh place-items-center bg-lilac px-6 text-center">
      <div>
        <h1 className="font-poster text-[clamp(2.6rem,8vw,5.5rem)]">Wrong door</h1>
        <p className="mx-auto mt-3 max-w-[44ch] text-[1.05rem]">{error}. The owner may have changed the code since they sent you this link. Ask them for a new one.</p>
        <Link to={CLUB.spaces} className="piece piece-butter mt-7 inline-flex min-h-13 items-center rounded-[1.3rem] px-7 font-semibold">Go to your spaces</Link>
      </div>
    </main>
  )
}
