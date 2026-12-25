import { Mic, MicOff, Video, VideoOff } from 'lucide-react'

import { CallTile } from '@/features/room-panel/CallTile'
import type { useMeshCall } from '@/features/room-panel/useMeshCall'
import { cn } from '@/lib/utils'

type Call = ReturnType<typeof useMeshCall>

function ControlButton({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  /* Off is the loud one: a muted mic has to be obvious at a glance. */
  return <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={on} className={cn('btn btn-icon', !on && '[--key:var(--color-diamonds)] text-bone')}>{children}</button>
}

/**
 * The call, at the top of the panel.
 *
 * Deliberately compact: this sits above the chat in a narrow column, so tiles
 * are small and two-up. The point is seeing that people are there, not filling
 * the screen with faces — anyone who wants that has the watch stage.
 */
export function CallSection({
  call,
  selfName,
  selfId,
  poppedOut,
  onPopOut,
}: {
  call: Call
  selfName: string
  selfId: string | undefined
  /** Socket id of the face in the floating window, or 'self'. */
  poppedOut: string | null
  onPopOut: (who: string | null) => void
}) {
  const joining = call.status === 'requesting'
  const live = call.status === 'live'

  if (!live) {
    return (
      <div className="shrink-0 border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0"><span className="block font-semibold">Talk out loud</span><span className="block truncate text-mist">{call.othersOnCall > 0 ? `${call.othersOnCall} already talking` : 'Nobody’s on yet'}</span></p>
          <button type="button" onClick={() => void call.join()} disabled={joining} className="btn btn-small btn-ink">{joining ? 'Starting' : call.othersOnCall > 0 ? 'Join them' : 'Start a call'}</button>
        </div>
        {call.error && <p role="alert" className="mt-2.5 font-medium text-signal-bright">{call.error}</p>}
        {/* Said before the call, not after it fails. */}
        {!call.relayAvailable && <p className="mt-2.5 text-[0.95rem] text-mist">This site has no relay set up, so calls only connect between people on the same network.</p>}
      </div>
    )
  }

  const shaky = call.peers.filter((peer) => peer.quality && ((peer.quality.loss ?? 0) >= 2 || (peer.quality.rtt ?? 0) >= 250))
  return (
    <div className="shrink-0 border-b border-line px-4 py-4">
      <div className="grid grid-cols-2 gap-2">
        <CallTile stream={call.localStream} name={selfName} personId={selfId ?? ''} muted={call.muted} cameraOff={call.cameraOff || !call.hasCamera} isSelf poppedOut={poppedOut === 'self'} onPopOut={() => onPopOut('self')} />
        {call.peers.map((peer) => (
          <CallTile key={peer.socketId} stream={peer.stream} name={peer.name} personId={peer.userId} muted={peer.muted} cameraOff={peer.cameraOff} failed={peer.failed} poppedOut={poppedOut === peer.socketId} onPopOut={() => onPopOut(peer.socketId)} />
        ))}
      </div>

      {call.peers.length === 0 && <p className="mt-3 px-1 text-mist">Waiting for someone to join you.</p>}
      {/* Only when a line is bad, so a bad call says why instead of just sounding bad. */}
      {shaky.map((peer) => <p key={peer.socketId} className="mt-2 px-1 text-[0.95rem] text-mist">{peer.name}’s line is {(peer.quality!.loss ?? 0) >= 5 || (peer.quality!.rtt ?? 0) >= 400 ? 'bad' : 'a bit shaky'}{peer.quality!.rtt !== null && `, ${peer.quality!.rtt} ms behind`}{!!peer.quality!.loss && `, ${peer.quality!.loss}% lost`}.</p>)}
      {call.peers.some((peer) => peer.failed) && <p className="mt-2 px-1 text-[0.95rem] text-mist">{call.relayAvailable ? 'One line couldn’t connect. That network may be blocking calls.' : 'One line couldn’t connect. People on different networks need a relay, and this site has none.'}</p>}
      {call.gameMuted && <p className="mt-2 px-1 font-medium" role="status">The game has muted you for now. It comes back by itself.</p>}

      {call.error && <p role="alert" className="mt-2 px-1 font-medium text-signal-bright">{call.error}</p>}
      <div className="mt-4 flex items-center gap-2">
        <ControlButton on={!call.muted} label={call.gameMuted ? 'Muted by the game for now' : call.muted ? 'Unmute' : 'Mute'} onClick={call.toggleMute}>{call.muted ? <MicOff aria-hidden className="size-5" /> : <Mic aria-hidden className="size-5" />}</ControlButton>
        <ControlButton on={!call.cameraOff} label={call.cameraOff ? 'Turn your camera on' : 'Turn your camera off'} onClick={() => void call.toggleCamera()}>{call.cameraOff ? <VideoOff aria-hidden className="size-5" /> : <Video aria-hidden className="size-5" />}</ControlButton>
        <button type="button" onClick={call.leave} className="btn btn-small ml-auto min-h-11">Leave the call</button>
      </div>
    </div>
  )
}
