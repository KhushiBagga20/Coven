import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { CovenLoader } from '@/components/mobius/Mobius'
import { ApiError } from '@/lib/api'
import { joinRoomByCode } from '@/features/rooms/api'
import { CLUB, dashboardPath } from '@/lib/routes'

/** Where an invite link lands. Holding the link is the permission, so it just lets you in. */
export function InvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState<{ says: string; shut: boolean } | null>(null)

  useEffect(() => {
    let live = true
    joinRoomByCode(code)
      .then((room) => live && navigate(dashboardPath(room.id), { replace: true }))
      .catch((cause: unknown) => live && setError({ says: cause instanceof Error ? cause.message : 'That link didn’t work', shut: cause instanceof ApiError && cause.status === 403 }))
    return () => {
      live = false
    }
  }, [code, navigate])

  if (!error) return <CovenLoader screen mood="room" line="Showing you in" />
  return (
    <main className="grid min-h-svh place-items-center px-6 text-center">
      <div>
        <h1 className="title title-xl">{error.shut ? 'No seat' : 'Wrong door'}</h1>
        <p className="mx-auto mt-5 max-w-[44ch] text-[1.1rem] text-mist">{error.says}. {error.shut ? 'Your link is fine. Ask the person who sent it to make room, then open it again.' : 'The owner may have changed the code since they sent you this link. Ask them for a new one.'}</p>
        <Link to={CLUB.home} className="btn btn-main mt-8">Go to your spaces</Link>
      </div>
    </main>
  )
}
