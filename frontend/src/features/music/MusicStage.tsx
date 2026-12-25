import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'

import { Crate } from '@/features/music/Crate'
import { Deck, type Beside } from '@/features/music/Deck'
import { LyricsPanel } from '@/features/music/LyricsPanel'
import { useMusic } from '@/features/music/MusicContext'
import { inkStyle, rgb, useSongInk } from '@/features/music/songInk'
import type { LibraryTrack } from '@/features/music/types'
import { useLibrary } from '@/features/music/useLibrary'
import { useLyrics } from '@/features/music/useLyrics'
import { inkBoard } from '@/features/play/Board'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { calm, SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Listen. With nothing on there's one thing to do, find a song, so that's the
 * whole screen. Once something's playing the record has the middle of the room
 * to itself, lit in its own colours; the songs and the words come in beside it
 * when they're asked for, and the record moves over.
 */
export function MusicStage({ insetRight = 0, selfId }: { insetRight?: number; selfId?: string }) {
  const { roomId, snapshot, connected, send } = useMusic()
  const library = useLibrary(roomId)
  const track = snapshot?.track ?? null
  const ink = useSongInk(track)
  const wide = useMediaQuery('(min-width: 900px)')

  /* Yours, not the room's: reading along is a way of looking at the song. */
  const [beside, setBeside] = useState<Beside>(null)
  const { lyrics, loading, available } = useLyrics(snapshot?.roomId ?? null, track)
  useEffect(() => { if (available === false) setBeside((now) => (now === 'words' ? null : now)) }, [available])
  const panel = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  /* On a phone it opens underneath, so go to it rather than leave somebody wondering. */
  useEffect(() => {
    if (!wide) (beside ? panel : top).current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
  }, [beside, wide])

  useEffect(() => {
    if (!ink) return
    /* Never brighter than this: the title is written across it. */
    inkBoard(rgb(0.48, Math.min(0.19, ink.chroma), ink.hue).join(' '), rgb(0.3, Math.min(0.12, ink.chroma), ink.hue).join(' '))
    return () => inkBoard()
  }, [ink])

  const asTrack = useMemo<LibraryTrack | null>(
    () => track ? { source: track.source, ref: track.ref, title: track.title, artist: track.artist, album: track.album, artwork: track.artwork, duration: track.duration } : null,
    [track],
  )
  const toggleLike = useCallback(() => { if (asTrack) void library.toggleLike(asTrack) }, [asTrack, library])
  if (!roomId) return null

  return (
    <div className={cn('stage', ink && 'song-ink')} style={{ paddingRight: `${insetRight}rem`, ...inkStyle(ink) }}>
      {track && ink && <span aria-hidden className="song-light" />}
      {!connected && <p role="status" className="shrink-0 bg-chalk px-4 py-2 text-center font-semibold text-void">Reconnecting</p>}
      <div className="flex min-h-0 flex-1 flex-col max-[899px]:overflow-y-auto min-[900px]:flex-row" data-lenis-prevent>
        {track && (
          <motion.div ref={top} layout={wide ? 'position' : false} transition={SPRING.page} className="flex min-w-0 shrink-0 flex-col min-[900px]:flex-1 min-[900px]:shrink min-[900px]:overflow-y-auto max-[899px]:min-h-full" data-lenis-prevent>
            <Deck liked={asTrack ? library.isLiked(asTrack) : false} onToggleLike={toggleLike} beside={beside} onBeside={setBeside} hasWords={!!available} selfId={selfId} />
          </motion.div>
        )}
        {/* Always here, only hidden, so what you were looking for and a song on its way up are still there when you come back. */}
        <div ref={panel} hidden={!!track && !beside} className={cn('relative flex min-h-0 min-w-0 flex-col [&[hidden]]:hidden', track ? 'arrive shrink-0 bg-void/60 max-[899px]:min-h-full min-[900px]:my-3 min-[900px]:mr-3 min-[900px]:w-[54%] min-[900px]:rounded-[1.6rem]' : 'flex-1')}>
          {track && <button type="button" onClick={() => setBeside(null)} className="btn btn-small absolute right-4 top-4 z-10 min-[900px]:right-6"><X aria-hidden className="size-4.5" /> Close</button>}
          {track && beside === 'words' && <LyricsPanel lyrics={lyrics} loading={loading} onSeek={(seconds) => send('music:control', { action: 'seek', position: seconds })} />}
          <div hidden={!!track && beside === 'words'} className={cn('flex min-h-0 flex-1 flex-col [&[hidden]]:hidden', track && 'pt-12')}><Crate key={roomId} library={library} alone={!track} /></div>
        </div>
      </div>
    </div>
  )
}
