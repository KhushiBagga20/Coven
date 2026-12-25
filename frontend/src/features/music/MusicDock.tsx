import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play, SkipForward, X } from 'lucide-react'

import { useMusic } from '@/features/music/MusicContext'
import { Record } from '@/features/music/Record'
import { inkStyle, useSongInk } from '@/features/music/songInk'
import { cn } from '@/lib/utils'

/**
 * The music, still playing, while you are doing something else: play, skip,
 * and the way back to it. Anything more is one press away.
 */
export function MusicDock({ visible, onOpen, onLeave, insetRight = 0 }: {
  visible: boolean
  onOpen: () => void
  /** Stop hearing it. The room carries on, and opening Listen rejoins wherever it has got to. */
  onLeave: () => void
  /** Rem the chat is using, so this never hides behind it. */
  insetRight?: number
}) {
  const { snapshot, queue, send, singalong, playPause } = useMusic()
  const track = snapshot?.track ?? null
  const ink = useSongInk(track)
  return (
    <AnimatePresence>
      {visible && track && (
        <motion.div data-song={insetRight ? 'above' : 'corner'} className={cn('fixed bottom-[calc(var(--tabs)+0.25rem)] z-[120] max-w-[min(25rem,calc(100vw-2rem))] transition-[right] duration-350', !insetRight && 'min-[1600px]:bottom-3 min-[1600px]:max-w-[20rem]')} style={{ right: `calc(${insetRight}rem + 1rem)` }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <div style={inkStyle(ink)} className={cn('flex min-w-0 items-center gap-1 rounded-[1rem] bg-deep py-2 pl-2.5 pr-1.5 shadow-[0_1.2rem_2.5rem_-0.8rem_#000,0_0_0_1px_var(--color-line)]', ink && 'song-ink song-ground')}>
            <button type="button" onClick={onOpen} aria-label={`Open the deck. ${track.title}`} className="mr-1 flex min-w-0 items-center gap-3 rounded-lg text-left">
              <Record artwork={track.artwork} playing={!!snapshot?.playing} className="w-18 shrink-0" />
              <span className="min-w-0"><span className="block truncate font-semibold">{track.title}</span><span className="block truncate text-[0.95rem] text-mist">{singalong.singing ? 'You’re singing' : track.artist}</span></span>
            </button>
            <button type="button" onClick={playPause} aria-label={snapshot?.playing ? 'Pause for everyone' : 'Play for everyone'} className="btn btn-icon btn-quiet size-10 min-h-10">{snapshot?.playing ? <Pause aria-hidden className="size-5 fill-current" /> : <Play aria-hidden className="size-5 fill-current" />}</button>
            <button type="button" onClick={() => snapshot && send('music:next', { seq: snapshot.seq })} disabled={queue.length === 0} aria-label="The next one" className="btn btn-icon btn-quiet size-10 min-h-10"><SkipForward aria-hidden className="size-5 fill-current" /></button>
            <button type="button" onClick={onLeave} aria-label="Stop hearing it" title="Stop hearing it. Everyone else carries on." className="btn btn-icon btn-quiet size-10 min-h-10"><X aria-hidden className="size-5" /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
