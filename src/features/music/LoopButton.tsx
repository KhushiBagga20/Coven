import { Repeat, Repeat1 } from 'lucide-react'

import { useMusic } from '@/features/music/MusicContext'
import type { LoopMode } from '@/features/music/types'
import { cn } from '@/lib/utils'

/**
 * Loop, for whatever is playing — a YouTube song or an uploaded file alike.
 *
 * One button, three states, tapped round in order: off → once more → forever.
 * It is the room's setting, like play and skip: the server restarts the song
 * when it ends, so it loops for everybody in the room, including someone whose
 * page was opened before this button existed.
 */
const NEXT: Record<LoopMode, LoopMode> = { off: 'once', once: 'always', always: 'off' }
const SAYS: Record<LoopMode, string> = {
  off: 'Loop is off. Tap to play this song once more',
  once: 'Plays once more. Tap to loop forever',
  always: 'Looping forever. Tap to turn loop off',
}

export function LoopButton({ className, iconClassName = 'size-5' }: { className?: string; iconClassName?: string }) {
  const { snapshot, send } = useMusic()
  const mode: LoopMode = snapshot?.loop ?? 'off'
  const on = mode !== 'off'
  const Icon = mode === 'once' ? Repeat1 : Repeat

  return (
    <button
      type="button"
      onClick={() => send('music:control', { action: 'loop', mode: NEXT[mode] })}
      /* Settable before a song is picked: switch it on, then choose what to loop. */
      disabled={!snapshot}
      aria-label={SAYS[mode]}
      title={SAYS[mode]}
      aria-pressed={on}
      className={cn('btn btn-icon btn-quiet relative', on && 'bg-chalk text-void', className)}
    >
      <Icon aria-hidden className={iconClassName} />
      {mode === 'always' && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-spades text-[0.85rem] font-bold leading-none text-press">
          ∞
        </span>
      )}
    </button>
  )
}
