import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Link2, Plus, Search, Trash2, Upload } from 'lucide-react'

import { Sheet } from '@/components/coven/Sheet'
import { CovenLoader } from '@/components/mobius/Mobius'
import { Spinner } from '@/components/mobius/Spinner'
import { UploadBar } from '@/components/coven/UploadBar'
import * as musicApi from '@/features/music/api'
import { useMusic } from '@/features/music/MusicContext'
import { TrackRow } from '@/features/music/TrackRow'
import { UpNext } from '@/features/music/UpNext'
import { isExternalPlaylistLink, trackKey, type LibraryTrack, type Playlist, type TrackSearchResult } from '@/features/music/types'
import type { useLibrary } from '@/features/music/useLibrary'
import { StageTitle } from '@/features/play/StageTitle'
import { UploadStopped } from '@/lib/upload'
import { cn } from '@/lib/utils'

type View = 'next' | 'played' | 'liked' | 'playlists'

/** A YouTube result, in the shape the rest of the app stores songs in. */
const fromSearch = (result: TrackSearchResult): LibraryTrack => ({
  source: 'youtube',
  ref: result.id,
  title: result.title,
  artist: result.channel,
  album: null,
  artwork: result.thumbnail,
  duration: null,
})

/** The fields the queue takes — a playlist row carries an id and position too. */
const toResolved = (track: LibraryTrack) => ({
  source: track.source,
  ref: track.ref,
  title: track.title,
  artist: track.artist,
  album: track.album,
  artwork: track.artwork,
  duration: track.duration,
})

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/**
 * The crate: one box to find anything, and four piles.
 *
 * Every pile is the same list of the same rows. There is no home page of
 * shelves, because the thing people come here for is the box at the top.
 */
export function Crate({ library, alone }: { library: ReturnType<typeof useLibrary>; /** Nothing's playing, so this is the whole screen. */ alone: boolean }) {
  const { roomId, snapshot, canSearch, onQueued, queue, setQueue, send, playPause, playLoose } = useMusic()

  const [view, setView] = useState<View>(queue.length > 0 ? 'next' : 'played')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<TrackSearchResult[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /*
   * The open playlist by id, read from the library each render.
   *
   * Holding the playlist object itself froze it at the moment it was opened:
   * songs added to it, removed from it, or arriving from an import all changed
   * the library but never the page showing it.
   */
  const [openPlaylistId, setOpenPlaylistId] = useState<string | null>(null)
  const openPlaylist = library.playlists.find((one) => one.id === openPlaylistId) ?? null
  const [recent, setRecent] = useState<LibraryTrack[] | null>(null)
  const [recentLoading, setRecentLoading] = useState(true)
  const [recentFailed, setRecentFailed] = useState(false)
  const [recentRefresh, setRecentRefresh] = useState(0)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  /* The song waiting on a playlist that does not exist yet. */
  const [newListFor, setNewListFor] = useState<LibraryTrack | null>(null)

  const filePicker = useRef<HTMLInputElement>(null)

  const current = snapshot?.track ?? null
  const playing = snapshot?.playing ?? false

  const showingRecent = view === 'played'
  /* Recents change when a different song starts, not when the queue does. */
  const playingKey = snapshot?.track ? `${snapshot.track.source}:${snapshot.track.ref}` : ''
  useEffect(() => {
    if (!showingRecent || !roomId) return
    let active = true
    setRecentLoading(true)
    setRecentFailed(false)
    musicApi.fetchSuggestions(roomId)
      .then(({ history }) => { if (active) setRecent(history) })
      .catch(() => { if (active) setRecentFailed(true) })
      .finally(() => { if (active) setRecentLoading(false) })
    return () => { active = false }
  }, [showingRecent, roomId, playingKey, recentRefresh])

  /**
   * Put a song in the room's queue, and optionally on right now.
   *
   * Everything reachable from here is a `LibraryTrack`, not a queue row, so
   * both actions go through the same add — the only difference is whether the
   * room is asked to load it immediately or leave it for later.
   */
  const enqueue = useCallback(
    async (track: LibraryTrack, playNow: boolean, next = false) => {
      if (!roomId) return
      setError(null)
      try {
        const queued = await musicApi.addToQueue(roomId, toResolved(track), { next })
        onQueued(queued, playNow)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not add that')
      }
    },
    [roomId, onQueued],
  )

  /** A whole playlist onto the queue, the first song on now. */
  const playAll = useCallback(
    async (tracks: LibraryTrack[], shuffled: boolean) => {
      if (!roomId || tracks.length === 0) return
      setError(null)
      const order = shuffled ? shuffle(tracks) : tracks
      try {
        const queued = await musicApi.addManyToQueue(roomId, order.slice(0, 200).map(toResolved))
        onQueued(queued, true)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not play that')
      }
    },
    [roomId, onQueued],
  )

  const importLink = useCallback(
    async (link: string) => {
      const created = await library.importPlaylist(link)
      if (created) {
        setView('playlists')
        setOpenPlaylistId(created.id)
      }
    },
    [library],
  )

  const play = useCallback(
    (track: LibraryTrack) => {
      if (current && trackKey(current) === trackKey(track)) playPause()
      else playLoose(toResolved(track))
    },
    [playLoose, current, playPause],
  )

  const runSearch = useCallback(async () => {
    const value = query.trim()
    if (!value || !roomId) return

    setBusy(true)
    setError(null)
    setResults(null)

    try {
      /* A Spotify or Apple Music list cannot play here, but its songs can. */
      if (isExternalPlaylistLink(value)) {
        await importLink(value)
        setQuery('')
        return
      }

      const looksLikeLink = /^https?:\/\//i.test(value) || /^[\w-]{11}$/.test(value)

      /* A pasted link is an instruction, not a query — resolving it names the
         song properly and puts it straight on. */
      if (looksLikeLink) {
        const resolved = await musicApi.resolveInput(roomId, value)
        await enqueue(resolved, true)
        setQuery('')
        return
      }

      if (!canSearch) {
        setError('Searching isn’t set up on this server. Paste a link instead.')
        return
      }

      setResults(await musicApi.searchTracks(roomId, value))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not search')
    } finally {
      setBusy(false)
    }
  }, [query, roomId, canSearch, enqueue, importLink])

  const stopper = useRef<AbortController | null>(null)
  const upload = useCallback(
    async (file: File | undefined) => {
      if (!file || !roomId) return
      const mine = new AbortController()
      stopper.current = mine
      setError(null)
      setUploadProgress(0)
      try {
        const resolved = await musicApi.uploadTrack(roomId, file, setUploadProgress, mine.signal)
        await enqueue(resolved, true)
      } catch (cause) {
        if (!(cause instanceof UploadStopped)) setError(cause instanceof Error ? cause.message : 'Upload failed')
      } finally {
        setUploadProgress(null)
      }
    },
    [roomId, enqueue],
  )

  const rowProps = useCallback(
    (track: LibraryTrack) => ({
      track,
      playing,
      current: current?.source === track.source && current.ref === track.ref,
      liked: library.isLiked(track),
      playlists: library.playlists,
      onPlay: () => play(track),
      onQueue: () => void enqueue(track, false),
      onPlayNext: () => void enqueue(track, false, true),
      onLike: () => void library.toggleLike(track),
      onAddToPlaylist: (playlistId: string) => void library.addToPlaylist(playlistId, track),
      onNewPlaylist: () => {
        setNewListFor(track)
      },
    }),
    [playing, current, library, play, enqueue],
  )

  const go = (next: View) => {
    setView(next)
    setOpenPlaylistId(null)
    setResults(null)
  }
  const piles: [View, string][] = [['next', queue.length ? `Up next, ${queue.length}` : 'Up next'], ['played', 'Played here'], ['liked', 'Liked'], ['playlists', 'Playlists']]

  return (
    <div className="fade-end min-w-0 flex-1 min-[900px]:overflow-y-auto" data-lenis-prevent>
      <input ref={filePicker} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/opus,audio/wav,audio/flac" className="hidden" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = '' }} />
      <Sheet open={newListFor !== null} onClose={() => setNewListFor(null)} title="A new playlist" lead={newListFor ? `“${newListFor.title}” goes in first. Everyone in the space can see it.` : undefined}>
        <NameForm action="Make it" onSubmit={(name) => {
          const track = newListFor
          setNewListFor(null)
          if (track) void library.createPlaylist(name).then((created) => { if (created) void library.addToPlaylist(created.id, track) })
        }} />
      </Sheet>

      {alone && <div className="sheet pt-[clamp(1.6rem,6svh,3.75rem)]"><StageTitle text="What are we listening to?" /></div>}
      <div className={cn('mx-auto px-5 pb-16', alone ? 'max-w-3xl pt-6' : 'max-w-4xl pt-6 min-[900px]:px-10 min-[900px]:pt-10')}>
        <form className="flex gap-2" role="search" onSubmit={(event) => { event.preventDefault(); void runSearch() }}>
          <input className="field min-h-14 px-5 text-[1.1rem]" aria-label={canSearch ? 'Find a song, or paste a link' : 'Paste a link to a song'} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={canSearch ? 'Find a song, or paste a link' : 'Paste a YouTube or audio link'} spellCheck={false} autoComplete="off" />
          <button type="submit" disabled={busy || !query.trim()} className="btn btn-main min-h-14 max-sm:w-14 max-sm:px-0">{busy ? <Spinner aria-hidden className="size-5" /> : <Search aria-hidden className="size-5" />}<span className="max-sm:sr-only">{canSearch ? 'Search' : 'Play'}</span></button>
        </form>
        {uploadProgress === null
          ? <p className={cn('mt-3 text-mist', alone && 'text-center')}>Spotify and Apple Music playlist links work too. Or <button type="button" className="link text-chalk" onClick={() => filePicker.current?.click()}><Upload aria-hidden className="mr-1 inline size-4.5 align-[-0.15em]" />upload a file</button>.</p>
          : <UploadBar className="mt-3" name="your song" fraction={uploadProgress} onCancel={() => stopper.current?.abort()} />}
        {error && <p role="alert" className="mt-4 font-medium text-signal-bright">{error}</p>}

        {results ? (
          <section aria-label="Search results" className="mt-8">
            <div className="flex items-baseline justify-between gap-4 pb-2"><h2 className="title title-m">What we found</h2><button type="button" className="link" onClick={() => setResults(null)}>Clear</button></div>
            {results.length === 0 ? <p className="py-5 text-mist">Nothing by that name. Try fewer words.</p> : results.map((result) => <TrackRow key={result.id} {...rowProps(fromSearch(result))} note={result.kind ?? undefined} />)}
          </section>
        ) : (
          <>
            <div role="group" aria-label="Songs" className={cn('scrollbar-none -mx-5 mt-7 flex gap-2 overflow-x-auto px-5 min-[900px]:mx-0 min-[900px]:flex-wrap min-[900px]:px-0', alone && 'sm:justify-center')}>
              {piles.filter(([id]) => !alone || id !== 'next' || queue.length > 0).map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => go(id)} className="choice shrink-0">{label}</button>)}
            </div>
            <div className="mt-5">
              {openPlaylist ? (
                <PlaylistDetail
                  playlist={openPlaylist}
                  roomId={roomId}
                  rowProps={rowProps}
                  onBack={() => setOpenPlaylistId(null)}
                  onPlay={(shuffled) => void playAll(openPlaylist.tracks, shuffled)}
                  onAdd={(track) => library.addToPlaylist(openPlaylist.id, track)}
                  onRemove={(trackId) => void library.removeFromPlaylist(openPlaylist.id, trackId)}
                />
              ) : view === 'next' ? (
                roomId && <UpNext roomId={roomId} items={queue} nowPlayingId={current?.id ?? null} onQueueChange={setQueue} onPlayNow={(next) => send('music:load', { trackId: next.id })} />
              ) : view === 'played' ? (
                <>
                  {recentFailed && <p role="alert" className="py-3 font-medium text-signal-bright">We couldn’t fetch what’s been played. <button type="button" className="link" onClick={() => setRecentRefresh((value) => value + 1)}>Try again</button></p>}
                  {!recent && recentLoading && <CovenLoader line="Flicking through" className="py-10" />}
                  {recent?.map((track) => <TrackRow key={trackKey(track)} {...rowProps(track)} />)}
                  {recent?.length === 0 && <p className={cn('py-5 text-mist', alone && 'text-center')}>Nothing’s been played here yet.</p>}
                </>
              ) : view === 'liked' ? (
                library.liked.length === 0 ? <p className={cn('py-5 text-mist', alone && 'text-center')}>Press the heart on any song and it’s kept here. Only you see this pile.</p> : library.liked.map((track) => <TrackRow key={trackKey(track)} {...rowProps(track)} />)
              ) : (
                <Playlists library={library} onOpen={(playlist) => setOpenPlaylistId(playlist.id)} onImport={importLink} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function NameForm({ action, onSubmit }: { action: string; onSubmit: (name: string) => void }) {
  const [name, setName] = useState('')
  return (
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (name.trim()) onSubmit(name.trim()) }}>
      <input autoFocus className="field" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} aria-label="Its name" placeholder="Name it" />
      <button type="submit" disabled={!name.trim()} className="btn btn-main">{action}</button>
    </form>
  )
}

type RowProps = (track: LibraryTrack) => React.ComponentProps<typeof TrackRow>
const songs = (n: number) => (n === 1 ? '1 song' : `${n} songs`)

function Playlists({ library, onOpen, onImport }: { library: ReturnType<typeof useLibrary>; onOpen: (playlist: Playlist) => void; onImport: (link: string) => Promise<void> }) {
  /* One of the two ways in is open at a time — they share the same row. */
  const [mode, setMode] = useState<'idle' | 'name' | 'import'>('idle')
  const [value, setValue] = useState('')
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const close = () => {
    setMode('idle')
    setValue('')
    setProblem(null)
  }

  const submit = async () => {
    const text = value.trim()
    if (!text || working) return
    setWorking(true)
    setProblem(null)
    try {
      if (mode === 'import' || isExternalPlaylistLink(text)) {
        await onImport(text)
      } else {
        /* Straight into the new playlist, where its songs get added. */
        const created = await library.createPlaylist(text)
        if (created) onOpen(created)
      }
      close()
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : 'That did not work')
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      {mode === 'idle' ? (
        <div className="mb-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode('name')} className="btn btn-small"><Plus aria-hidden className="size-4.5" /> New playlist</button>
          <button type="button" onClick={() => setMode('import')} className="btn btn-small"><Link2 aria-hidden className="size-4.5" /> Bring one from Spotify or Apple Music</button>
        </div>
      ) : (
        <form className="mb-5" onSubmit={(event) => { event.preventDefault(); void submit() }}>
          <div className="flex flex-wrap gap-2">
            <input autoFocus value={value} onChange={(event) => setValue(event.target.value)} aria-label={mode === 'import' ? 'Playlist link' : 'Playlist name'} placeholder={mode === 'import' ? 'Paste the playlist’s link' : 'Name it'} spellCheck={mode !== 'import'} disabled={working} className="field w-auto flex-1" />
            <button type="submit" disabled={working || !value.trim()} className="btn btn-main">{working && <Spinner aria-hidden className="size-5" />}{mode === 'import' ? 'Bring it over' : 'Make it'}</button>
            <button type="button" onClick={close} className="btn">Never mind</button>
          </div>
          {mode === 'import' && !problem && <p className="mt-2.5 max-w-[60ch] text-mist">It has to be a public playlist. We find each song on YouTube Music, up to the first 100.</p>}
          {problem && <p role="alert" className="mt-2.5 font-medium text-signal-bright">{problem}</p>}
        </form>
      )}
      {library.playlists.length === 0 ? <p className="text-mist">No playlists yet. Anyone here can open the ones you make.</p> : (
        <ul className="hair">
          {library.playlists.map((playlist) => {
            const importing = playlist.importing && !playlist.importing.finished ? playlist.importing : null
            const art = playlist.tracks[0]?.artwork
            return (
              <li key={playlist.id} className="flex items-center border-b border-line">
                <button type="button" onClick={() => onOpen(playlist)} className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-1 text-left -outline-offset-2">
                  <span className="size-16 shrink-0 overflow-hidden rounded-[0.6rem] bg-elevated">{art && <img src={art} alt="" className="size-full object-cover" />}</span>
                  <span className="min-w-0"><span className="title title-s block truncate pb-0.5">{playlist.name}</span><span className="block truncate text-mist">{importing ? `Finding songs, ${importing.done} of ${importing.total}` : `${songs(playlist.tracks.length)}, by ${playlist.createdBy.name}`}</span></span>
                </button>
                <button type="button" onClick={() => void library.removePlaylist(playlist.id)} aria-label={`Delete ${playlist.name}`} className="btn btn-icon btn-quiet"><Trash2 aria-hidden className="size-5" /></button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

/** How an import is going, and what it could not find once it is done. */
function ImportStatus({ progress }: { progress: NonNullable<Playlist['importing']> }) {
  if (!progress.finished) {
    return (
      <div role="status" className="mt-5">
        <p className="font-semibold">Finding the songs, {progress.done} of {progress.total}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left bg-hearts transition-transform duration-500" style={{ transform: `scaleX(${progress.total > 0 ? progress.done / progress.total : 0})` }} /></div>
      </div>
    )
  }
  if (progress.missed.length === 0) return null
  return <details className="mt-5 text-mist"><summary className="cursor-pointer">{progress.missed.length === 1 ? 'One song wasn’t' : `${progress.missed.length} songs weren’t`} on YouTube Music</summary><ul className="mt-2 list-disc pl-5">{progress.missed.map((name) => <li key={name}>{name}</li>)}</ul></details>
}

/** Searching from inside a playlist, straight into it. */
function AddSongs({ roomId, playlist, onAdd }: { roomId: string | null; playlist: Playlist; onAdd: (track: LibraryTrack) => Promise<void> }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LibraryTrack[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [adding, setAdding] = useState<Set<string>>(new Set())

  const inPlaylist = useMemo(() => new Set(playlist.tracks.map(trackKey)), [playlist.tracks])

  const search = async () => {
    const value = query.trim()
    if (!value || !roomId) return
    setBusy(true)
    setProblem(null)
    try {
      if (/^https?:\/\//i.test(value) || /^[\w-]{11}$/.test(value)) {
        /* A pasted song link goes straight in. */
        const resolved = await musicApi.resolveInput(roomId, value)
        await onAdd(resolved)
        setQuery('')
        setResults(null)
      } else {
        setResults((await musicApi.searchTracks(roomId, value)).map(fromSearch))
      }
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : 'Could not search')
    } finally {
      setBusy(false)
    }
  }

  const add = async (track: LibraryTrack) => {
    const key = trackKey(track)
    setAdding((current) => new Set(current).add(key))
    try {
      await onAdd(track)
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : 'Could not add that')
    } finally {
      setAdding((current) => {
        const next = new Set(current)
        next.delete(key)
        return next
      })
    }
  }

  return (
    <div className="mt-6">
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void search() }}>
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Find a song to add" placeholder="Find a song to add" spellCheck={false} className="field" />
        <button type="submit" disabled={busy || !query.trim()} aria-label="Find it" className="btn btn-icon size-12">{busy ? <Spinner aria-hidden className="size-5" /> : <Search aria-hidden className="size-5" />}</button>
      </form>
      {problem && <p role="alert" className="mt-2.5 font-medium text-signal-bright">{problem}</p>}
      {results && (
        <div className="mt-3 rounded-[1.1rem] border border-line bg-deep px-4 py-2">
          <div className="flex justify-between py-2"><span className="font-semibold">{results.length ? 'Press plus to add' : 'Nothing by that name'}</span><button type="button" className="link" onClick={() => { setResults(null); setQuery('') }}>Done</button></div>
          <ul>
            {results.map((track) => {
              const key = trackKey(track)
              const added = inPlaylist.has(key)
              const pending = adding.has(key)
              return (
                <li key={key} className="flex items-center gap-3 border-t border-line py-2">
                  <span className="size-11 shrink-0 overflow-hidden border border-chalk bg-elevated">{track.artwork && <img src={track.artwork} alt="" className="size-full object-cover" />}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{track.title}</span><span className="block truncate text-mist">{track.artist}</span></span>
                  <button type="button" disabled={added || pending} onClick={() => void add(track)} aria-label={added ? `${track.title} is in it` : `Add ${track.title}`} className="btn btn-icon btn-quiet">{pending ? <Spinner aria-hidden className="size-5" /> : added ? <Check aria-hidden className="size-5" /> : <Plus aria-hidden className="size-5" />}</button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

function PlaylistDetail({ playlist, roomId, rowProps, onBack, onPlay, onAdd, onRemove }: { playlist: Playlist; roomId: string | null; rowProps: RowProps; onBack: () => void; onPlay: (shuffled: boolean) => void; onAdd: (track: LibraryTrack) => Promise<void>; onRemove: (trackId: string) => void }) {
  const importing = playlist.importing ?? null
  const stillImporting = importing !== null && !importing.finished
  return (
    <section aria-label={playlist.name}>
      <button type="button" onClick={onBack} className="link inline-flex items-center gap-1.5"><ArrowLeft aria-hidden className="size-4.5" /> All playlists</button>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><h2 className="title title-l">{playlist.name}</h2><p className="mt-2 text-mist">{songs(playlist.tracks.length)}, by {playlist.createdBy.name}</p></div>
        {playlist.tracks.length > 0 && <div className="flex gap-2"><button type="button" onClick={() => onPlay(false)} className="btn btn-main">Play it</button><button type="button" onClick={() => onPlay(true)} className="btn">Shuffle</button></div>}
      </div>
      {importing && <ImportStatus progress={importing} />}
      {!stillImporting && <AddSongs key={playlist.id} roomId={roomId} playlist={playlist} onAdd={onAdd} />}
      <div className="hair mt-6">
        {playlist.tracks.map((track, index) => <TrackRow key={track.id} index={index} {...rowProps(track)} onRemove={() => onRemove(track.id)} removeLabel="Take it out of this playlist" />)}
        {playlist.tracks.length === 0 && !stillImporting && <p className="py-5 text-mist">Nothing in it yet.</p>}
      </div>
    </section>
  )
}
