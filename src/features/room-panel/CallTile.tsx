import { FaceOf } from '@/features/avatar/known'
import { useEffect, useRef } from 'react'
import { MicOff, PictureInPicture2 } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * One face in the call.
 *
 * The stream is attached through a ref rather than a `src` — `srcObject` takes
 * a MediaStream object, which has no URL to put in an attribute.
 */
export function CallTile({
  stream,
  name,
  personId,
  muted,
  cameraOff,
  failed = false,
  isSelf = false,
  poppedOut = false,
  onPopOut,
}: {
  stream: MediaStream | null
  name: string
  /** Whose face to show when there is no picture. */
  personId: string
  muted: boolean
  cameraOff: boolean
  failed?: boolean
  isSelf?: boolean
  /** This face is currently in the floating window, so the slot stands empty. */
  poppedOut?: boolean
  onPopOut?: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (video.current && video.current.srcObject !== stream) {
      video.current.srcObject = stream
    }
  }, [stream])

  const live = stream && !cameraOff && !failed && !poppedOut

  return (
    <div className="group relative aspect-[4/3] overflow-hidden rounded-[0.9rem] border-[1.5px] border-chalk bg-sky text-press">
      <video
        ref={video}
        autoPlay
        playsInline
        /* Picture only: the call's sound plays from CallAudio, which stays on
           when this panel is closed. (Your own would howl anyway.) */
        muted
        className={cn(
          'size-full object-cover',
          /* Mirrored, because a self-view that moves the wrong way is
             disorienting. Remote faces are left as they are. */
          isSelf && '-scale-x-100',
          !live && 'invisible',
        )}
      />
      {!live && (
        <div className="absolute inset-0 grid place-items-center text-center">
          {poppedOut ? <span className="font-semibold">In its own window</span> : failed ? <span className="px-3 font-semibold">Couldn’t connect</span> : <FaceOf id={personId} className="size-16" />}
        </div>
      )}
      {onPopOut && !poppedOut && <button type="button" onClick={onPopOut} aria-label={`Float ${isSelf ? 'your' : `${name}’s`} video`} title="Float it" className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-press text-paper opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><PictureInPicture2 aria-hidden className="size-4" /></button>}
      <span className="absolute bottom-1.5 left-1.5 flex max-w-[calc(100%-0.75rem)] items-center gap-1.5 rounded-full bg-press px-2.5 text-[0.92rem] font-semibold text-paper"><span className="truncate">{isSelf ? 'You' : name}</span>{muted && <MicOff aria-label="Muted" className="size-3.5 shrink-0" />}</span>
    </div>
  )
}
