import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'

import type { RemotePeer } from '@/features/room-panel/useMeshCall'

/**
 * The call's sound, always on while you are on the call.
 *
 * It used to come out of the video tiles, which only exist while the room
 * panel is open — close the panel (to watch something, or because on a phone
 * it covers the screen) and you stopped hearing and seeing everyone, while
 * they still heard you and assumed you could hear them. Sound now lives here,
 * mounted for as long as the call is, and the tiles are picture only.
 *
 * If the browser won't start sound without a tap, a small button says so
 * rather than leaving a silent call that looks connected.
 */
export function CallAudio({ peers, selfId }: { peers: RemotePeer[]; selfId: string | undefined }) {
  const [blocked, setBlocked] = useState(false)
  const [retry, setRetry] = useState(0)
  /* Never your own voice, which is what being on the call from two places at once would play you. */
  const live = peers.filter((peer) => peer.stream && peer.userId !== selfId)

  return (
    <>
      {live.map((peer) => (
        <PeerAudio key={peer.socketId} stream={peer.stream!} retry={retry} onBlocked={() => setBlocked(true)} onPlaying={() => setBlocked(false)} />
      ))}
      {blocked && live.length > 0 && (
        <button
          type="button"
          onClick={() => setRetry((n) => n + 1)}
          className="btn btn-ink fixed bottom-24 left-1/2 z-[150] -translate-x-1/2"
        >
          <Volume2 aria-hidden className="size-5" /> Tap to hear the call
        </button>
      )}
    </>
  )
}

function PeerAudio({ stream, retry, onBlocked, onPlaying }: { stream: MediaStream; retry: number; onBlocked: () => void; onPlaying: () => void }) {
  const audio = useRef<HTMLAudioElement>(null)
  const report = useRef({ onBlocked, onPlaying })
  report.current = { onBlocked, onPlaying }

  useEffect(() => {
    const element = audio.current
    if (!element) return
    if (element.srcObject !== stream) element.srcObject = stream
    element
      .play()
      .then(() => report.current.onPlaying())
      .catch(() => report.current.onBlocked())
  }, [stream, retry])

  return <audio ref={audio} autoPlay className="hidden" />
}
