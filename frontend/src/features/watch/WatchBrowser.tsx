import { useEffect, useRef, useState } from 'react'
import { Search, Upload } from 'lucide-react'

import { CovenLoader } from '@/components/mobius/Mobius'
import { Spinner } from '@/components/mobius/Spinner'
import { CardBack } from '@/features/deck/CourtCard'
import { PictureCard } from '@/features/deck/Card'
import { OnNow } from '@/features/play/OnNow'
import { StageTitle } from '@/features/play/StageTitle'
import * as watchApi from '@/features/watch/api'
import { PosterCard, PosterGrid } from '@/features/watch/PosterCard'
import { QueuePanel } from '@/features/watch/QueuePanel'
import { StreamingHub } from '@/features/watch/StreamingHub'
import { cancelUpload, setSeenInPlace, startUpload, useUpload } from '@/features/watch/uploadJobs'
import type { LibraryEntry, QueueItem, ResolvedSource, SearchResult, WatchItem } from '@/features/watch/types'
import { apiUrl } from '@/lib/config'
import { UploadStopped } from '@/lib/upload'
import { cn } from '@/lib/utils'

function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function fromLibrary(entry: LibraryEntry): ResolvedSource {
  return {
    source: 'file', ref: entry.hls ?? entry.ref, title: entry.title,
    thumbnail: entry.thumbnail, duration: entry.duration,
  }
}

/**
 * Choosing what to watch.
 *
 * One table: a box that takes a search or a link, then the films as cards. What
 * is on and what is coming only take up room when there is something to show.
 * The streaming services are a second page because they work differently:
 * everyone plays their own copy.
 */
export function WatchBrowser({
  roomId, visible, canSearch, queue, current, playing,
  ready, onQueued, onQueueChange, onPlayQueued, onResume,
}: {
  roomId: string
  visible: boolean
  canSearch: boolean
  queue: QueueItem[]
  current: WatchItem | null
  playing: boolean
  ready: boolean
  onQueued: (queued: watchApi.Queued, playNow: boolean) => void
  onQueueChange: (items: QueueItem[]) => void
  onPlayQueued: (item: QueueItem) => void
  onResume: () => void
}) {
  const [library, setLibrary] = useState<LibraryEntry[] | null>(null)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  /* What we have and what YouTube has, or the services that need a subscription. */
  const [place, setPlace] = useState<'videos' | 'services'>('videos')
  const [query, setQuery] = useState('')
  const [libraryFilter, setLibraryFilter] = useState('')
  const [other, setOther] = useState('')
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [pending, setPending] = useState<ResolvedSource | null>(null)
  const [pendingDelete, setPendingDelete] = useState<LibraryEntry | null>(null)
  const [action, setAction] = useState<string | null>(null)
  const inFlight = useRef(false)
  const visibleRef = useRef(visible)
  visibleRef.current = visible
  const sending = useUpload()
  /* The upload belongs to the app, not to this panel — see `uploadJobs`. */
  const progress = sending?.status === 'sending' && sending.roomId === roomId ? sending.fraction : null
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const deleteTrigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!visible) return
    let active = true
    setLibraryError(null)
    watchApi.fetchLibrary(roomId)
      .then((items) => { if (active) setLibrary(items) })
      .catch((error: unknown) => {
        if (active) setLibraryError(error instanceof Error ? error.message : 'Could not load the server library.')
      })
    return () => { active = false }
  }, [roomId, visible, refresh])

  useEffect(() => {
    if (pendingDelete) deleteDialog.current?.showModal()
    else if (deleteDialog.current?.open) {
      deleteDialog.current.close()
      deleteTrigger.current?.focus()
    }
  }, [pendingDelete])

  async function perform(label: string, task: () => Promise<void>, fallback: string) {
    if (inFlight.current) return
    inFlight.current = true
    setAction(label)
    setMessage(null)
    try {
      await task()
    } catch (error) {
      /* You stopped it yourself, so you know. */
      if (error instanceof UploadStopped) return
      setMessage({ text: error instanceof Error ? error.message : fallback, error: true })
    } finally {
      inFlight.current = false
      setAction(null)
    }
  }

  async function add(item: ResolvedSource, playNow: boolean, next = false) {
    const queued = await watchApi.addToQueue(roomId, item, { next })
    onQueued(queued, playNow)
    if (!playNow) setMessage({ text: next ? `${item.title} is on next.` : `${item.title} is lined up.`, error: false })
  }

  function choose(item: ResolvedSource, playNow: boolean, next = false) {
    if (playNow && current?.ref === item.ref && current.source === item.source) {
      onResume()
      return
    }
    void perform(item.ref, () => add(item, playNow, next), 'Could not add this video.')
  }

  function submit(value: string, mode: 'search' | 'other') {
    value = value.trim()
    if (!value) return
    const resolve = mode === 'other' || /^https?:\/\//i.test(value) || /^[\w-]{11}$/.test(value)
    void perform(mode, async () => {
      setPending(null)
      if (resolve) {
        const item = await watchApi.resolveInput(roomId, value)
        if (item.note) setPending(item)
        else await add(item, true)
      } else {
        if (!canSearch) throw new Error('Paste a YouTube or direct video link to continue.')
        setResults(null)
        setResults(await watchApi.searchVideos(roomId, value))
      }
    }, 'Could not open this video.')
  }

  function upload(file: File | undefined) {
    if (!file) return
    void perform('upload', async () => {
      const queued = await startUpload(roomId, file)
      /* Only put it on if this panel is still the one being looked at — a film
         that finishes while somebody is elsewhere waits in Up next instead of
         starting for the whole room unannounced. */
      onQueued(queued, visibleRef.current)
      setRefresh((value) => value + 1)
    }, 'Could not upload this video.')
  }

  const filtered = library?.filter((entry) => entry.title.toLowerCase().includes(libraryFilter.trim().toLowerCase()))
  const disabled = action !== null || !ready || sending?.status === 'sending'

  function renderCard(item: ResolvedSource, at: number, details: { subtitle?: string; playable?: boolean; reason?: string } = {}, entry?: LibraryEntry) {
    return (
      <PosterCard
        key={entry?.file ?? item.ref}
        item={{ ...item, ...details }}
        at={at}
        current={current?.source === item.source && current.ref === item.ref}
        playing={playing}
        busy={disabled}
        onPlay={() => choose(item, true)}
        onQueue={() => choose(item, false)}
        onPlayNext={() => choose(item, false, true)}
        onDelete={entry && (() => {
          deleteTrigger.current = document.activeElement as HTMLElement | null
          setPendingDelete(entry)
        })}
      />
    )
  }

  return (
    <div hidden={!visible} className="fade-end absolute inset-0 overflow-y-auto overscroll-contain" data-lenis-prevent>
      <input ref={filePicker} type="file" accept="video/mp4,video/webm,video/ogg,video/quicktime" hidden
        onChange={(event) => { upload(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />

      <div className="sheet pb-16 pt-[clamp(1.6rem,6svh,3.75rem)]">
        <StageTitle text="What are we watching?" />

        <div className="mx-auto mt-6 flex max-w-3xl flex-col items-center gap-4">
          <div className="flex gap-2" role="group" aria-label="Where to look">
            <button type="button" className="choice" aria-pressed={place === 'videos'} onClick={() => setPlace('videos')}>Videos</button>
            <button type="button" className="choice" aria-pressed={place === 'services'} onClick={() => setPlace('services')}>Streaming services</button>
          </div>
          {place === 'videos' && (
            <form className="flex w-full gap-2" role="search" onSubmit={(event) => { event.preventDefault(); submit(query, 'search') }}>
              <input className="field min-h-14 px-5 text-[1.1rem]" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={canSearch ? 'Search YouTube, or paste a video link' : 'Paste a video link'} placeholder={canSearch ? 'Search YouTube, or paste a link' : 'Paste a YouTube link, or a link to a video file'} spellCheck={false} autoComplete="off" />
              <button type="submit" className="btn btn-main min-h-14 max-sm:w-14 max-sm:px-0" disabled={disabled || !query.trim()}>{action === 'search' ? <Spinner aria-hidden className="size-5" /> : <Search aria-hidden className="size-5" />}<span className="max-sm:sr-only">{canSearch ? 'Search' : 'Open'}</span></button>
            </form>
          )}
          {message && <p className={cn('text-center font-medium', message.error && 'text-signal-bright')} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
          {pending && (
            <div className="panel arrive w-full p-6 text-center">
              <p>{pending.note}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-main" disabled={disabled} onClick={() => {
                  void perform(pending.ref, async () => { await add(pending, true); setPending(null) }, 'Could not start the countdown.')
                }}>Start a countdown</button>
                <button type="button" className="btn" onClick={() => setPending(null)}>Never mind</button>
              </div>
            </div>
          )}
        </div>

        {current && (
          <div className="mt-9">
            <OnNow onClick={onResume} line={playing ? 'On now' : 'Paused'} title={current.title} action="Back to it" card={<PictureCard src={current.thumbnail && apiUrl(current.thumbnail)} className="aspect-video w-32 sm:w-44" />} />
          </div>
        )}
        {queue.some((item) => item.id !== current?.id) && (
          <section aria-labelledby="next" className="mt-10">
            <h3 id="next" className="title title-m text-center">Up next</h3>
            <QueuePanel roomId={roomId} items={queue} nowPlayingId={current?.id ?? null} disabled={!ready} onQueueChange={onQueueChange} onPlayNow={onPlayQueued} />
          </section>
        )}

        {place === 'videos' ? (
          <>
            {results && (
              <section aria-label="Search results" className="mt-11">
                <div className="mb-6 flex items-baseline justify-center gap-4"><h3 className="title title-m">On YouTube</h3><button type="button" className="link" onClick={() => setResults(null)}>Clear</button></div>
                {results.length === 0 ? <p className="text-center text-mist">Nothing by that name. Try fewer words.</p> : <PosterGrid>{results.map((result, i) => renderCard({ source: 'youtube', ref: result.id, title: result.title, thumbnail: result.thumbnail, duration: null }, i, { subtitle: result.channel }))}</PosterGrid>}
              </section>
            )}

            <section aria-labelledby="ours" className="mt-11">
              <div className="mb-6 flex min-h-10 flex-wrap items-center justify-center gap-x-5 gap-y-3">
                <h3 id="ours" className="title title-m">Your own videos</h3>
                {(library?.length ?? 0) > 6 && <input type="search" className="field min-h-10 w-44 py-1" aria-label="Find one of your videos" placeholder="Find one" value={libraryFilter} onChange={(event) => setLibraryFilter(event.target.value)} />}
              </div>
              {libraryError && <p className="text-center font-medium text-signal-bright" role="alert">{libraryError} <button type="button" className="link" onClick={() => setRefresh((value) => value + 1)}>Try again</button></p>}
              {!library && !libraryError && <CovenLoader line="Fetching your videos" />}
              {!!library?.length && filtered?.length === 0 && <p className="text-center text-mist">None by that name.</p>}
              {library && (
                <PosterGrid>
                  {!libraryFilter && <UploadCard fraction={progress} disabled={disabled} alone={library.length === 0} onPick={() => filePicker.current?.click()} />}
                  {filtered?.map((entry, i) => renderCard(fromLibrary(entry), i + 1, {
                    subtitle: formatBytes(entry.bytes),
                    playable: entry.playable,
                    reason: !entry.playable ? 'Browsers can’t play this kind of file' : !entry.fastStart && !entry.hls ? 'May take a moment to start' : undefined,
                  }, entry))}
                </PosterGrid>
              )}
            </section>
          </>
        ) : (
          <>
            <StreamingHub key={roomId} roomId={roomId} current={current} ready={ready} visible={visible}>
            <section aria-labelledby="other" className="panel p-6 sm:p-8">
              <h3 id="other" className="title title-m">Somewhere else entirely?</h3>
              <p className="mt-2 max-w-[56ch] text-mist">Type what it’s called, or paste its link. Everyone opens it themselves, and you all press play on the same count of three.</p>
              <form className="mt-5 flex max-w-2xl gap-2" onSubmit={(event) => { event.preventDefault(); submit(other, 'other') }}>
                <input className="field" value={other} onChange={(event) => setOther(event.target.value)} aria-label="A title or a link" placeholder="A title or a link" spellCheck={false} autoComplete="off" />
                <button type="submit" className="btn" disabled={disabled || !other.trim()}>{action === 'other' && <Spinner aria-hidden className="size-5" />}Count us in</button>
              </form>
            </section>
            </StreamingHub>
          </>
        )}
      </div>

      <dialog ref={deleteDialog} className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-[1.25rem] border border-line bg-void p-7 text-chalk backdrop:bg-press/60" aria-labelledby="watch-delete-title" onCancel={(event) => {
        event.preventDefault()
        if (action !== 'delete') setPendingDelete(null)
      }}>
        {pendingDelete && <>
          <h3 id="watch-delete-title" className="title title-m">Delete this video?</h3>
          <p className="mt-3 text-mist">{pendingDelete.title} will be gone from the server for everyone. You can’t undo it.</p>
          {message?.error && <p role="alert" className="mt-3 font-medium text-signal-bright">{message.text}</p>}
          <div className="mt-7 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" autoFocus disabled={action === 'delete'} onClick={() => setPendingDelete(null)}>Keep it</button>
            <button type="button" className="btn btn-ink" disabled={disabled} onClick={() => {
              void perform('delete', async () => {
                await watchApi.deleteFromLibrary(roomId, pendingDelete.file)
                setLibrary((items) => items?.filter((entry) => entry.file !== pendingDelete.file) ?? null)
                setPendingDelete(null)
              }, 'Could not delete this video.')
            }}>{action === 'delete' ? 'Deleting' : 'Delete it'}</button>
          </div>
        </>}
      </dialog>
    </div>
  )
}

/** The next film, face down until somebody puts one there. */
function UploadCard({ fraction, disabled, alone, onPick }: { fraction: number | null; disabled: boolean; alone: boolean; onPick: () => void }) {
  const card = useRef<HTMLLIElement>(null)
  const sending = fraction !== null
  /* While you can see it here, the floating one would only be saying it twice. */
  useEffect(() => {
    if (!sending || !card.current) return
    const watcher = new IntersectionObserver(([entry]) => setSeenInPlace(!!entry?.isIntersecting), { threshold: 0.9 })
    watcher.observe(card.current)
    return () => { watcher.disconnect(); setSeenInPlace(false) }
  }, [sending])
  return (
    <li ref={card} className="arrive relative min-w-0">
      {fraction !== null && <button type="button" onClick={cancelUpload} className="btn btn-small absolute bottom-0 right-0">Cancel</button>}
      <button type="button" onClick={onPick} disabled={disabled} className="group block w-full rounded-[1rem] text-left outline-offset-4">
        <span className="picture-card aspect-video">
          <span className="art bg-press"><CardBack fill className="absolute inset-0 opacity-45 transition-opacity duration-300 group-hover:opacity-100" /><span className="relative grid size-16 place-items-center rounded-full bg-hearts text-bone transition-[scale] duration-300 ease-(--spring) group-hover:scale-112">{fraction === null ? <Upload aria-hidden className="size-7" /> : <span className="title text-[1.15rem] tabular-nums">{Math.round(fraction * 100)}%</span>}</span></span>
        </span>
        <span className="title title-s mt-3.5 block pl-1.5">{fraction === null ? 'Upload a film' : 'Uploading'}</span>
        <span className="mt-0.5 block pl-1.5 text-mist">{fraction !== null ? 'Carry on, it won’t stop' : alone ? 'It plays for everyone here, in step.' : 'Straight from this server'}</span>
      </button>
    </li>
  )
}
