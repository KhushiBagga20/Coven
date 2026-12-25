import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Search, X } from 'lucide-react'

import { CovenLoader } from '@/components/mobius/Mobius'
import { Spinner } from '@/components/mobius/Spinner'
import { PictureCard } from '@/features/deck/Card'
import { OnNow } from '@/features/play/OnNow'
import { apiUrl } from '@/lib/config'
import { cn } from '@/lib/utils'
import { StreamingSetup } from './StreamingSetup'
import {
  catalogPage, discoverPage, netMirrorTitleUrl, openStreamingTitle, PROVIDERS, streamingDetails, streamingResume, streamKey,
  type CatalogPage, type Checkpoint, type DiscoverPage, type StreamDetails, type StreamOffer, type StreamProvider, type StreamTitle,
  type ViewingRequest,
} from './streaming'
import { formatTime, type WatchItem } from './types'
import { useExtensionInstalled } from './useExtensionInstalled'

type Filter = 'all' | StreamProvider
type Kind = 'all' | StreamTitle['kind']

/** The services with a list to browse. The extension also works on Netflix, opened directly. */
const SERVICES = ['hotstar', 'prime'] as const
const OPEN = [{ name: 'Netflix', url: 'https://www.netflix.com/' }, ...SERVICES.map((id) => PROVIDERS[id])]
const KINDS: [Kind, string][] = [['all', 'Everything'], ['movie', 'Films'], ['series', 'Series']]

const providerOf = (key: string) => key.startsWith('net77:') ? 'net77' : key.startsWith('hotstar:') ? 'hotstar' : 'prime'
const about = (item: StreamTitle) => [item.kind === 'series' ? 'Series' : 'Film', item.year, item.kind === 'movie' && item.runtime ? `${item.runtime} min` : null].filter(Boolean).join(', ')

function TitleCard({ item, onChoose }: { item: StreamTitle; onChoose: (item: StreamTitle) => void }) {
  return (
    <button type="button" className="group block w-full min-w-0 rounded-[1rem] text-left outline-offset-4" onClick={() => onChoose(item)}>
      <PictureCard src={item.poster} className="aspect-[2/3]" fallback={<span className="title title-s line-clamp-5 px-3 text-center">{item.title}</span>} />
      <strong className="title title-s mt-3 block truncate pb-0.5" title={item.title}>{item.title}</strong>
      <span className="block truncate text-[0.95rem] text-mist">{item.offers.map((offer) => PROVIDERS[offer.provider].name).join(', ')}</span>
    </button>
  )
}

/** A row that scrolls sideways on its own. The last cover is always cut, so it looks like there is more. */
function Shelf({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className={cn('mt-10', className)}>
      <h3 className="title title-m mb-2 text-center">{label}</h3>
      <div className="mx-auto flex w-fit max-w-full snap-x gap-4 overflow-x-auto overscroll-x-contain px-1 pb-3 pt-3 [scrollbar-width:thin]" tabIndex={0}>{children}</div>
    </section>
  )
}

function Titles({ items, onChoose }: { items: StreamTitle[]; onChoose: (item: StreamTitle) => void }) {
  return <div className="grid justify-center grid-cols-[repeat(auto-fill,minmax(9.5rem,12rem))] gap-x-4 gap-y-7">{items.map((item) => <TitleCard key={item.id} item={item} onChoose={onChoose} />)}</div>
}

function Resume({ label, items, busy, installed, onResume }: { label: string; items: Checkpoint[]; busy: boolean; installed: boolean; onResume: (item: Checkpoint) => void }) {
  if (!items.length) return null
  return (
    <Shelf label={label} className="min-w-0 max-w-full lg:max-w-[calc(50%-1rem)]">
      {items.map((item) => {
        const look = 'group flex w-76 shrink-0 snap-start items-center gap-4 rounded-[1.1rem] bg-deep p-3 text-left transition-colors hover:bg-elevated'
        const content = <>
          <PictureCard src={item.thumbnail} className="aspect-[2/3] w-18 shrink-0" />
          <span className="min-w-0 flex-1 pr-1">
            <strong className="block truncate font-semibold" title={item.title}>{item.title}</strong>
            <span className="block truncate text-[0.95rem] text-mist">From {formatTime(item.position)}, {PROVIDERS[providerOf(item.mediaKey)].name}</span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full bg-hearts" style={{ width: item.duration ? `${Math.min(100, item.position / item.duration * 100)}%` : '0%' }} /></span>
          </span>
        </>
        return installed
          ? <button key={item.mediaKey} type="button" disabled={busy} className={look} onClick={() => onResume(item)}>{content}</button>
          : <a key={item.mediaKey} className={look} href={item.ref} target="_blank" rel="noopener noreferrer">{content}</a>
      })}
    </Shelf>
  )
}

/**
 * Films on services people pay for. Everyone plays their own copy in their own
 * tab; the extension keeps the tabs in step. So this is a list to choose from
 * and a way in, never a player.
 */
export function StreamingHub({ roomId, current, ready, visible, children }: {
  roomId: string; current: WatchItem | null; ready: boolean; visible: boolean
  /** The other way to watch apart, which sits beside this one's. */
  children?: ReactNode
}) {
  const [page, setPage] = useState<CatalogPage | null>(null)
  const [discover, setDiscover] = useState<DiscoverPage | null>(null)
  const [browseError, setBrowseError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [input, setInput] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [kind, setKind] = useState<Kind>('all')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CatalogPage | null>(null)
  const [searchError, setSearchError] = useState(false)
  const [more, setMore] = useState(false)
  const [moreNotice, setMoreNotice] = useState('')
  const [selected, setSelected] = useState<StreamTitle | null>(null)
  const [details, setDetails] = useState<StreamDetails | null>(null)
  const [detailsError, setDetailsError] = useState(false)
  const [season, setSeason] = useState('')
  const [resume, setResume] = useState<{ personal: Checkpoint[]; room: Checkpoint[] }>({ personal: [], room: [] })
  const [opening, setOpening] = useState(false)
  const [launchError, setLaunchError] = useState('')
  const extension = useExtensionInstalled()
  const [major, minor] = (extension ?? '').split('.').map(Number)
  const installed = major > 0 || minor >= 8
  const netMirrorInstalled = major > 0 || minor >= 9
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!visible) return
    let active = true
    setBrowseError(false)
    catalogPage(roomId).then((next) => { if (active) setPage(next) }).catch(() => { if (active) setBrowseError(true) })
    // The shelves are extra: without them the page falls back to the plain browse list.
    discoverPage(roomId).then((next) => { if (active) setDiscover(next) }).catch(() => undefined)
    return () => { active = false }
  }, [roomId, visible, refresh])

  useEffect(() => {
    if (!visible || !query) return
    let active = true
    setResults(null)
    setSearchError(false)
    catalogPage(roomId, { q: query })
      .then((value) => { if (active) setResults(value) })
      .catch(() => { if (active) setSearchError(true) })
    return () => { active = false }
  }, [roomId, visible, query, refresh])

  useEffect(() => {
    if (!visible) return
    let active = true
    const load = () => {
      if (!document.hidden) void streamingResume(roomId)
        .then((value) => { if (active) setResume(value) }).catch(() => undefined)
    }
    load()
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', load)
    }
  }, [roomId, visible, current?.id])

  useEffect(() => {
    if (!selected || !visible) return
    const panel = dialog.current
    if (!panel?.open) panel?.showModal()
    return () => { panel?.close(); trigger.current?.focus() }
  }, [selected, visible])

  useEffect(() => {
    if (!selected || selected.kind !== 'series') return
    let active = true
    streamingDetails(roomId, selected.id).then((value) => {
      if (!active) return
      setDetails(value)
      setSeason(value.episodes[0]?.season ?? '')
    }).catch(() => { if (active) setDetailsError(true) })
    return () => { active = false }
  }, [roomId, selected])

  function choose(item: StreamTitle) {
    trigger.current = document.activeElement as HTMLElement | null
    setDetails(null)
    setDetailsError(false)
    setLaunchError('')
    setSeason('')
    setSelected(item)
  }

  async function launch(input: Omit<ViewingRequest, 'roomId'>) {
    if (opening) return
    setOpening(true)
    setLaunchError('')
    try {
      await openStreamingTitle({ ...input, roomId })
      setSelected(null)
    } catch (error) {
      setLaunchError(error instanceof Error ? error.message : 'Could not open the provider.')
    } finally {
      setOpening(false)
    }
  }

  async function loadMore() {
    if (!page?.next || more) return
    setMore(true)
    setMoreNotice('')
    try {
      const next = await catalogPage(roomId, { cursor: page.next })
      if (next.source === 'limited' || next.source === 'offline') {
        setMoreNotice(next.source === 'limited' ? 'That’s the free limit for now.' : 'Couldn’t load more titles right now.')
      }
      setPage(current => ({
        ...next, titles: [...new Map([...(current?.titles ?? []), ...next.titles].map(item => [item.id, item])).values()],
        next: next.source === 'limited' || next.source === 'offline' ? current?.next ?? null : next.next,
      }))
    } catch {
      setMoreNotice('Couldn’t load more titles right now.')
    } finally {
      setMore(false)
    }
  }

  const matchesFilters = (item: StreamTitle) => (kind === 'all' || item.kind === kind) &&
    (filter === 'all' || item.offers.some(offer => offer.provider === filter))
  const browse = (page?.titles ?? []).filter(matchesFilters)
  const visibleResults = (results?.titles ?? []).filter(matchesFilters)
  // Lead every shelf with titles the page has not shown yet; repeats move to its end.
  const shown = new Set<string>()
  const shelves = (discover?.shelves ?? []).map(shelf => {
    const items = shelf.titles.filter(matchesFilters)
    const ordered = shelf.ranked ? items : [...items.filter(item => !shown.has(item.id)), ...items.filter(item => shown.has(item.id))]
    for (const item of items) shown.add(item.id)
    return { ...shelf, titles: ordered }
  }).filter(shelf => shelf.titles.length >= (shelf.ranked ? 3 : 4))
  const discovering = shelves.length > 0
  const roomKey = current?.source === 'external' ? streamKey(current.ref) : null
  const roomProvider = roomKey ? providerOf(roomKey) : null
  const roomOpenUrl = current && roomKey && roomProvider === 'net77' && netMirrorInstalled
    ? netMirrorTitleUrl(roomKey.slice('net77:'.length), current.title) : current?.ref
  const roomCard = { line: 'The room is watching', title: current?.title, card: <PictureCard src={current?.thumbnail && apiUrl(current.thumbnail)} className="aspect-video w-32 sm:w-44" /> }
  const chosenOffers = selected?.offers.filter(offer => filter === 'all' || offer.provider === filter) ?? []
  const seasons = [...new Set((details?.episodes ?? []).filter(episode => episode.offers.some(offer => filter === 'all' || offer.provider === filter)).map(episode => episode.season))]
  const selectedSeason = seasons.includes(season) ? season : seasons[0]
  const episodes = details?.episodes.filter(episode => episode.season === selectedSeason) ?? []
  const source = query ? results?.source : page?.source
  const sourceMessage = source === 'limited' ? 'The list of what’s on has hit its free limit for now. These are the ones we already had.'
    : source === 'offline' ? 'The list of what’s on isn’t answering just now.'
    : source === 'unconfigured' ? 'This site isn’t connected to a list of what’s on. Open the service yourself and start the room from its panel.' : ''

  function offerButton(offer: StreamOffer, label: string, canSync = true) {
    const content = <>{PROVIDERS[offer.provider].name}{offer.access === 'free' && ', free'}{(!installed || !canSync) && <ArrowUpRight aria-hidden className="size-4.5" />}</>
    return !installed || !canSync
      ? <a key={offer.provider} className="btn" href={offer.url} target="_blank" rel="noopener noreferrer">{content}</a>
      : <button key={offer.provider} className="btn btn-main" type="button" disabled={!ready || opening} onClick={() => void launch({
          url: offer.url, title: label, mode: roomKey && streamKey(offer.url) === roomKey ? 'join' : 'room', thumbnail: selected?.poster,
        })}>{content}</button>
  }

  return (
    <div className="mt-4">
      {/* Without a list there is nothing to search or sort, so nothing here pretends otherwise. */}
      {page?.source !== 'unconfigured' && <>
      <form className="mx-auto flex max-w-3xl gap-2" role="search" onSubmit={(event) => { event.preventDefault(); setQuery(input.trim()) }}>
        <input type="search" className="field min-h-14 px-5 text-[1.1rem]" aria-label="Find a film or series" placeholder="Find a film or series" maxLength={100} value={input} onChange={(event) => {
          setInput(event.target.value)
          if (!event.target.value) setQuery('')
        }} />
        <button type="submit" className="btn btn-main min-h-14 max-sm:w-14 max-sm:px-0" disabled={!input.trim()}><Search aria-hidden className="size-5" /><span className="max-sm:sr-only">Search</span></button>
      </form>
      <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Service">
          {(['all', ...SERVICES] as const).map((id) => <button key={id} type="button" className="choice" aria-pressed={id === filter} onClick={() => setFilter(id)}>{id === 'all' ? 'Both services' : PROVIDERS[id].name}</button>)}
        </div>
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Kind">
          {KINDS.map(([id, label]) => <button key={id} type="button" className="choice" aria-pressed={id === kind} onClick={() => setKind(id)}>{label}</button>)}
        </div>
      </div>
      </>}

      {roomProvider && current && roomOpenUrl && (
        <div className="mt-8">
          {(roomProvider === 'net77' ? netMirrorInstalled : installed)
            ? <OnNow {...roomCard} action="Join them" disabled={!ready || opening} onClick={() => void launch({ url: roomOpenUrl, title: current.title, mode: 'join' })} />
            : <OnNow {...roomCard} action={`Open ${PROVIDERS[roomProvider].name}`} href={roomOpenUrl} />}
        </div>
      )}

      {!selected && launchError && <p className="mt-5 text-center font-medium text-signal-bright" role="alert">{launchError}</p>}
      {sourceMessage && <p className="mx-auto mt-6 max-w-[56ch] text-center text-mist" role="status">{sourceMessage}</p>}

      {query ? (
        <section aria-label="Search results" className="mt-10">
          <div className="mb-5 flex items-baseline justify-center gap-4"><h3 className="title title-m">“{query}”</h3><button type="button" className="link" onClick={() => { setInput(''); setQuery('') }}>Clear</button></div>
          {!results && !searchError ? <CovenLoader line="Asking around" />
            : searchError ? <p className="font-medium text-signal-bright" role="alert">That search didn’t go through. <button type="button" className="link" onClick={() => setRefresh((n) => n + 1)}>Try again</button></p>
            : visibleResults.length ? <Titles items={visibleResults} onChoose={choose} />
            : <p className="text-mist">Neither service has it, as far as we can see.</p>}
        </section>
      ) : (
        <>
          {/* Side by side where there is room. Whichever is the only one stands in the middle. */}
          <div className="flex justify-center gap-x-8 max-lg:flex-col max-lg:items-center">
          <Resume label="Carry on together" items={resume.room} busy={!ready || opening} installed={installed} onResume={(item) => void launch({
            url: item.ref, title: item.title, mode: item.mediaKey === roomKey ? 'join' : 'room', position: item.position, thumbnail: item.thumbnail,
          })} />
          <Resume label="Carry on by yourself" items={resume.personal} busy={!ready || opening} installed={installed} onResume={(item) => void launch({
            url: item.ref, title: item.title, mode: 'solo', position: item.position, thumbnail: item.thumbnail,
          })} />
          </div>
          {!page && !browseError && <CovenLoader line="Seeing what’s on" className="py-12" />}
          {browseError && <p className="mt-8 font-medium text-signal-bright" role="alert">We couldn’t see what’s on. <button type="button" className="link" onClick={() => setRefresh((n) => n + 1)}>Try again</button></p>}
          {shelves.map((shelf) => <Shelf key={shelf.id} label={shelf.label}>{shelf.titles.map((item) => <div key={item.id} className="w-38 shrink-0 snap-start sm:w-42"><TitleCard item={item} onChoose={choose} /></div>)}</Shelf>)}
          {browse.length > 0 && <section aria-label="Everything" className="mt-10"><h3 className="title title-m mb-5 text-center">{discovering ? 'And everything else' : 'Popular just now'}</h3><Titles items={browse} onChoose={choose} /></section>}
          {page && page.titles.length > 0 && browse.length === 0 && <p className="mt-8 text-mist">Nothing like that on this list.</p>}
          {moreNotice && <p className="mt-5 text-mist" role="status">{moreNotice}</p>}
          {page?.next && <button type="button" className="btn mt-8" disabled={more} onClick={() => void loadMore()}>{more && <Spinner aria-hidden className="size-5" />}More</button>}
        </>
      )}

      <div className="mt-10 grid items-start gap-5 lg:grid-cols-2">
      <section aria-labelledby="direct" className="panel p-6 sm:p-8">
        <h3 id="direct" className="title title-m">Start from the service</h3>
        <p className="mt-2 max-w-[56ch] text-mist">Open it, play something, then choose “Start the room on this” in the panel the extension adds. Everybody needs their own subscription.</p>
        <div className="mt-5 flex flex-wrap gap-2">{OPEN.map((service) => <a key={service.name} className="btn btn-small" href={service.url} target="_blank" rel="noopener noreferrer">{service.name} <ArrowUpRight aria-hidden className="size-4.5" /></a>)}</div>
        <StreamingSetup />
        {(page?.titles.length || results?.titles.length) ? <p className="mt-6 text-[0.95rem] text-mist">Listings from <a className="link" href="https://www.movieofthenight.com/about/api" target="_blank" rel="noopener noreferrer">Movie of the Night</a>, some pictures from <a className="link" href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a>.</p> : null}
      </section>
      {children}
      </div>

      <dialog ref={dialog} className="m-auto max-h-[min(50rem,calc(100%-2rem))] w-[min(44rem,calc(100%-2rem))] max-w-none overflow-y-auto overscroll-contain rounded-[1.25rem] bg-deep p-0 text-chalk shadow-[0_0_0_1px_var(--color-line)] backdrop:bg-press/75" aria-labelledby="stream-title" data-lenis-prevent onCancel={(event) => {
        event.preventDefault()
        setSelected(null)
      }}>
        {selected && <>
          {selected.backdrop && <img src={selected.backdrop} alt="" className="aspect-[2/1] w-full border-b border-line object-cover" onError={(event) => { event.currentTarget.hidden = true }} />}
          <div className="relative p-6 sm:p-8">
            <button type="button" autoFocus className="btn btn-icon btn-quiet absolute right-4 top-4" aria-label="Close" onClick={() => setSelected(null)}><X aria-hidden className="size-6" /></button>
            <h2 id="stream-title" className="title title-l pr-12">{selected.title}</h2>
            <p className="mt-2 text-mist">{about(selected)}</p>
            {selected.overview && <p className="mt-5 max-w-[60ch]">{selected.overview}</p>}
            {launchError && <p className="mt-5 font-medium text-signal-bright" role="alert">{launchError}</p>}
            {opening && <p className="mt-5 flex items-center gap-2 text-mist" role="status"><Spinner aria-hidden className="size-5" /> Opening it</p>}
            {selected.kind === 'movie' ? (
              <div className="mt-6 flex flex-wrap gap-2">{chosenOffers.map((offer) => offerButton(offer, selected.title))}</div>
            ) : <>
              <div className="rule mt-7 flex items-center justify-between gap-4 pt-4"><h3 className="title title-s">Episodes</h3>{seasons.length > 1 && <select aria-label="Season" className="field min-h-10 w-auto py-1" value={selectedSeason} onChange={(event) => setSeason(event.target.value)}>{seasons.map((value) => <option key={value} value={value}>Season {value}</option>)}</select>}</div>
              {!details && !detailsError && <CovenLoader line="Counting episodes" />}
              {(detailsError || (details && !seasons.length)) && <><p className="mt-4 text-mist">Open the series and choose an episode there. Once it’s playing, start the room from the extension’s panel.</p><div className="mt-4 flex flex-wrap gap-2">{chosenOffers.map((offer) => offerButton(offer, selected.title, false))}</div></>}
              <ul>{episodes.map((episode) => {
                const offers = episode.offers.filter((offer) => filter === 'all' || offer.provider === filter)
                if (!offers.length) return null
                return <li key={`${episode.season}:${episode.episode}`} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"><span><span className="text-mist">{episode.episode}</span> <strong className="font-semibold">{episode.title || `Episode ${episode.episode}`}</strong></span><span className="flex flex-wrap gap-2">{offers.map((offer) => offerButton(offer, `${selected.title} S${episode.season} E${episode.episode}`))}</span></li>
              })}</ul>
            </>}
            {!installed && <StreamingSetup />}
          </div>
        </>}
      </dialog>
    </div>
  )
}
