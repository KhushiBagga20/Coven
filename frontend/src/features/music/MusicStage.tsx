import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Maximize, Minimize, X } from 'lucide-react'

import { Crate } from '@/features/music/Crate'
import { Deck, type Beside } from '@/features/music/Deck'
import { Disc } from '@/features/music/Disc'
import { Floor } from '@/features/music/Floor'
import { LyricsPanel } from '@/features/music/LyricsPanel'
import { useMusic } from '@/features/music/MusicContext'
import { useSharpCover } from '@/features/music/Record'
import { inkStyle, useSongInk } from '@/features/music/songInk'
import { titleParts } from '@/features/music/tempo'
import type { LibraryTrack } from '@/features/music/types'
import { useLibrary } from '@/features/music/useLibrary'
import { useLyrics } from '@/features/music/useLyrics'
import { usePulse } from '@/features/music/usePulse'
import { useFullScreen } from '@/hooks/useFullScreen'
import { useIdle } from '@/hooks/useIdle'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'

/**
 * Listen. With nothing on there's one thing to do, find a song, so that's the
 * whole screen. Once something's playing it's a dancefloor: the record in the
 * middle, the board under it lit to the beat, and what you press along the
 * bottom. The words and the songs come into the room with it when asked for.
 * Full screen it's only the room: leave it alone and the buttons go too.
 */
export function MusicStage({ insetRight: panel = 0, selfId }: { insetRight?: number; selfId?: string }) {
  const { roomId, snapshot, connected, send, error, soundHeld, elsewhere, singalong } = useMusic()
  const room = useRef<HTMLDivElement>(null)
  const { full, filled, toggle: toggleFull } = useFullScreen(room)
  /* The chat is left behind with the rest of the page, so there's nothing to make room for. */
  const insetRight = full ? 0 : panel
  const library = useLibrary(roomId)
  const track = snapshot?.track ?? null
  const ink = useSongInk(track)
  const cover = useSharpCover(track?.artwork ?? null)
  const wide = useMediaQuery(`(min-width: ${56 + insetRight}rem)`)

  /* Yours, not the room's: reading along is a way of looking at the song. */
  const [beside, setBeside] = useState<Beside>(null)
  const { lyrics, loading, available } = useLyrics(snapshot?.roomId ?? null, track)
  useEffect(() => { if (available === false) setBeside((now) => (now === 'words' ? null : now)) }, [available])

  /* Never while there's something you need to read or are in the middle of choosing. */
  const settled = full && !!snapshot?.playing && beside !== 'songs' && connected && !error && !singalong.error && !soundHeld && !elsewhere
  const idle = useIdle(room, settled)

  const disc = useRef<HTMLButtonElement>(null)
  const pulse = usePulse()

  const asTrack = useMemo<LibraryTrack | null>(
    () => track ? { source: track.source, ref: track.ref, title: track.title, artist: track.artist, album: track.album, artwork: track.artwork, duration: track.duration } : null,
    [track],
  )
  const toggleLike = useCallback(() => { if (asTrack) void library.toggleLike(asTrack) }, [asTrack, library])
  if (!roomId) return null

  const { name, note } = titleParts(track?.title ?? '')
  const by = [track?.artist, note ?? track?.album].filter(Boolean).join(', ')
  const long = name.length > 26
  /* One thing at a time on a narrow screen: the record steps out while you read or look. */
  const alone = !beside
  return (
    <div ref={room} className={cn('stage', ink && 'song-ink', full && 'stage-full', filled && 'stage-fill', idle && 'stage-idle')} style={{ paddingRight: `${insetRight}rem`, ...inkStyle(ink) }}>
      {track && ink && <Floor ink={ink} artwork={cover} read={pulse.read} playing={pulse.playing} disc={disc} />}
      {!connected && <p role="status" className="shrink-0 bg-chalk px-4 py-2 text-center font-semibold text-void">Reconnecting</p>}
      <button type="button" onClick={toggleFull} aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} className="btn btn-icon btn-quiet idles absolute top-3 z-20" style={{ right: `${insetRight + 0.75}rem` }}>{full ? <Minimize aria-hidden className="size-5" /> : <Maximize aria-hidden className="size-5" />}</button>
      <div className="flex min-h-0 flex-1">
        {track && (wide || alone) && (
          <motion.div layout="position" transition={SPRING.page} className={cn('flex min-w-0 flex-col items-center px-5 pb-1 pt-5 text-center', alone ? 'flex-1' : 'w-[40%] shrink-0 pl-7')}>
            <div className="disc-room"><Disc disc={disc} onTap={pulse.tappable ? pulse.tap : null} /></div>
            <h2 className={cn('title mt-5 line-clamp-2 max-w-[18em] shrink-0 text-balance pb-[0.08em] leading-[0.94] drop-shadow-[0_0.15em_0.5em_rgb(0_0_0/0.6)]', alone ? (long ? 'text-[clamp(1.8rem,3.6vw,var(--title-long,3.2rem))]' : 'text-[clamp(2.4rem,5.4vw,var(--title-short,4.8rem))]') : 'text-[clamp(1.7rem,2.6vw,2.5rem)]')}>{name}</h2>
            <p className="mt-1.5 max-w-full shrink-0 truncate text-[1.1rem] text-chalk/75">{by || ' '}</p>
            <p className="idles mt-1 min-h-6 shrink-0 text-chalk/60">{pulse.tappable && !pulse.set ? 'Tap the record on the beat and the lights lock to it' : ''}</p>
          </motion.div>
        )}
        {track && beside === 'words' && <LyricsPanel lyrics={lyrics} loading={loading} onSeek={(seconds) => send('music:control', { action: 'seek', position: seconds })} />}
        {/* Always here, only hidden, so what you were looking for and a song on its way up are still there when you come back. */}
        <div hidden={!!track && beside !== 'songs'} className={cn('relative flex min-h-0 min-w-0 flex-1 flex-col [&[hidden]]:hidden', track && 'song-shelf arrive')}>
          {track && <button type="button" onClick={() => setBeside(null)} aria-label="Close the songs" className="btn btn-icon btn-quiet absolute right-16 top-3 z-10"><X aria-hidden className="size-5" /></button>}
          <div className={cn('flex min-h-0 flex-1 flex-col', track && 'pt-9')}><Crate key={roomId} library={library} alone={!track} /></div>
        </div>
      </div>
      {track && !wide && beside && <p className="truncate px-6 pb-0.5 text-center font-semibold">{name}<span className="font-normal text-chalk/70">{track.artist ? `, ${track.artist}` : ''}</span></p>}
      {track && <Deck liked={asTrack ? library.isLiked(asTrack) : false} onToggleLike={toggleLike} beside={beside} onBeside={setBeside} hasWords={!!available} selfId={selfId} />}
    </div>
  )
}
