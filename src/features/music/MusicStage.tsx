import { useCallback, useEffect, useMemo, useState } from 'react'

import { Crate } from '@/features/music/Crate'
import { Deck } from '@/features/music/Deck'
import { LyricsPanel } from '@/features/music/LyricsPanel'
import { useMusic } from '@/features/music/MusicContext'
import type { LibraryTrack } from '@/features/music/types'
import { useLibrary } from '@/features/music/useLibrary'
import { useLyrics } from '@/features/music/useLyrics'

/**
 * Listen. With nothing on there's one thing to do, find a song, so that's the
 * whole screen. Once something's playing the record comes out on the left and
 * the songs move over; the words, when there are any, take the songs' place.
 */
export function MusicStage({ insetRight = 0, selfId }: { insetRight?: number; selfId?: string }) {
  const { roomId, snapshot, connected, send } = useMusic()
  const library = useLibrary(roomId)
  const track = snapshot?.track ?? null

  /* Yours, not the room's: reading along is a way of looking at the song. */
  const [words, setWords] = useState(false)
  const { lyrics, loading, available } = useLyrics(snapshot?.roomId ?? null, track)
  /* A song with no words brings the crate back, rather than leaving an empty half. */
  useEffect(() => { if (available === false) setWords(false) }, [available])

  const asTrack = useMemo<LibraryTrack | null>(
    () => track ? { source: track.source, ref: track.ref, title: track.title, artist: track.artist, album: track.album, artwork: track.artwork, duration: track.duration } : null,
    [track],
  )
  const toggleLike = useCallback(() => { if (asTrack) void library.toggleLike(asTrack) }, [asTrack, library])
  if (!roomId) return null

  return (
    <div className="stage" style={{ paddingRight: `${insetRight}rem` }}>
      {!connected && <p role="status" className="shrink-0 bg-chalk px-4 py-2 text-center font-semibold text-void">Reconnecting</p>}
      <div className="flex min-h-0 flex-1 flex-col max-[899px]:overflow-y-auto min-[900px]:flex-row" data-lenis-prevent>
        {track && <Deck liked={asTrack ? library.isLiked(asTrack) : false} onToggleLike={toggleLike} words={words} hasWords={!!available} onWords={() => setWords((on) => !on)} selfId={selfId} />}
        {track && words ? <LyricsPanel lyrics={lyrics} loading={loading} onSeek={(seconds) => send('music:control', { action: 'seek', position: seconds })} /> : <Crate key={roomId} library={library} alone={!track} />}
      </div>
    </div>
  )
}
