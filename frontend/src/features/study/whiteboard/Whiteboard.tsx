import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Circle, CloudOff, Copy, Eraser, FileX2, Highlighter, ImagePlus, Lasso, Maximize, Minimize, Minus, MoreHorizontal, MousePointer2, MoveUpRight, Pen, Plus, Presentation, Redo2, Shapes, Square, Trash2, Type, Undo2, type LucideIcon } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'

import { CovenLoader } from '@/components/mobius/Mobius'
import { Spinner } from '@/components/mobius/Spinner'
import { menuBox, menuItem } from '@/features/dock/Dock'
import { FaceOf } from '@/features/people/Face'
import { useFullScreen } from '@/hooks/useFullScreen'
import { getSocket } from '@/lib/socket'
import { cn } from '@/lib/utils'
import { WhiteboardLink, type Person } from './link'
import { PAGE, shifted, tintOf, type Box, type Item, type Paper, type Point, type ShapeKind } from './model'
import { colourOf, drawPage } from './paint'
import { pictureShelf, sendPicture } from './pictures'
import { Surface, type Hand, type SurfaceHandle, type Tool } from './Surface'

const TOOLS: { id: Tool; label: string; icon: LucideIcon }[] = [
  { id: 'pen', label: 'Pen', icon: Pen },
  { id: 'marker', label: 'Highlighter', icon: Highlighter },
  { id: 'rubber', label: 'Eraser', icon: Eraser },
  { id: 'shape', label: 'Shapes', icon: Shapes },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'select', label: 'Select and move', icon: Lasso },
  { id: 'pointer', label: 'Pointer, for showing people where to look', icon: MousePointer2 },
]
const SHAPES: { id: ShapeKind; label: string; icon: LucideIcon }[] = [
  { id: 'arrow', label: 'Arrow', icon: MoveUpRight },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'box', label: 'Box', icon: Square },
  { id: 'oval', label: 'Circle', icon: Circle },
]
const INKS: [string, string][] = [['ink', 'Plain'], ['#e0313f', 'Red'], ['#e39a12', 'Gold'], ['#2f9e68', 'Green'], ['#3f7de0', 'Blue'], ['#8f62d9', 'Violet']]
const MARKERS: [string, string][] = [['#ffd84d', 'Yellow'], ['#ff9db0', 'Pink'], ['#8fe3a8', 'Green'], ['#8fc7ff', 'Blue']]
const WIDTHS: Record<'pen' | 'marker' | 'shape' | 'text', [number, number, number]> = { pen: [4, 8, 16], marker: [24, 40, 64], shape: [4, 8, 16], text: [36, 56, 92] }
const PAPERS: [Paper, string][] = [['dots', 'Dots'], ['lines', 'Lines'], ['grid', 'Squares'], ['plain', 'Plain']]
type Styled = keyof typeof WIDTHS
const styled = (tool: Tool): tool is Styled => tool in WIDTHS

/** What each tool was last set to. Yours alone, and remembered on this device. */
const HAND_KEY = 'coven.whiteboard.hand'
type Kit = { styles: Record<Styled, { colour: string; width: number }>; shape: ShapeKind }
const KIT: Kit = { shape: 'arrow', styles: { pen: { colour: 'ink', width: 8 }, marker: { colour: '#ffd84d', width: 40 }, shape: { colour: 'ink', width: 8 }, text: { colour: 'ink', width: 56 } } }
function readKit(): Kit {
  try {
    const kept = JSON.parse(localStorage.getItem(HAND_KEY) ?? 'null') as Kit | null
    if (!kept) return KIT
    const styles = Object.fromEntries((Object.keys(WIDTHS) as Styled[]).map((tool) => {
      const one = kept.styles?.[tool]
      const colours = tool === 'marker' ? MARKERS : INKS
      return [tool, { colour: colours.some(([c]) => c === one?.colour) ? one.colour : KIT.styles[tool].colour, width: WIDTHS[tool].includes(one?.width) ? one.width : KIT.styles[tool].width }]
    })) as Kit['styles']
    return { styles, shape: SHAPES.some((s) => s.id === kept.shape) ? kept.shape : KIT.shape }
  } catch { return KIT }
}

export default function Whiteboard({ roomId, boardId, look, accent, insetRight, onClose }: {
  roomId: string
  boardId: string
  /** Study's own classes, so this reads the way the rest of it does. */
  look: string
  accent: string
  insetRight: number
  onClose: () => void
}) {
  const room = useRef<HTMLDivElement>(null)
  const { full, filled, toggle: toggleFull } = useFullScreen(room)
  const [link, setLink] = useState<WhiteboardLink | null>(null)
  useEffect(() => {
    const opened = new WhiteboardLink(getSocket(), boardId)
    setLink(opened)
    return () => opened.close()
  }, [boardId])
  return (
    <div ref={room} data-study-accent={accent} className={cn(look, full && 'stage-full', filled && 'stage-fill')} style={{ paddingRight: `${full ? 0 : insetRight}rem` }}>
      {link ? <Desk key={link.boardId} link={link} roomId={roomId} onClose={onClose} full={full} toggleFull={toggleFull} room={room} /> : <CovenLoader mood="content" className="h-full" />}
    </div>
  )
}

function Desk({ link, roomId, onClose, full, toggleFull, room }: { link: WhiteboardLink; roomId: string; onClose: () => void; full: boolean; toggleFull: () => void; room: React.RefObject<HTMLDivElement | null> }) {
  const meta = useSyncExternalStore(link.subscribe, link.snapshot)
  const { boardId } = link
  const surface = useRef<SurfaceHandle>(null)
  const [kit, setKit] = useState(readKit)
  const [tool, setTool] = useState<Tool>('pen')
  const [wanted, setWanted] = useState<string | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [times, setTimes] = useState(1)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [, redraw] = useState(0)

  /* A page can be taken out from under you: go to the one that's now in its place. */
  const spot = useRef(0)
  const found = meta.pages.findIndex((page) => page.id === wanted)
  const at = found >= 0 ? found : Math.min(spot.current, Math.max(0, meta.pages.length - 1))
  spot.current = at
  const page = meta.pages[at]
  const pageId = page?.id ?? null

  const [pictures, setPictures] = useState<{ get: (file: string) => CanvasImageSource | null } | null>(null)
  useEffect(() => {
    /* A new `get` each time one arrives, so the page knows to draw itself again. */
    const shelf = pictureShelf(roomId, boardId, () => setPictures({ get: (file) => shelf.get(file) }))
    setPictures({ get: shelf.get })
    return () => shelf.close()
  }, [boardId, roomId])

  useEffect(() => { try { localStorage.setItem(HAND_KEY, JSON.stringify(kit)) } catch { /* It just forgets. */ } }, [kit])
  const hand = useMemo<Hand>(() => ({ tool, shape: kit.shape, colour: styled(tool) ? kit.styles[tool].colour : 'ink', width: styled(tool) ? kit.styles[tool].width : 8 }), [kit, tool])

  const turnTo = useCallback((id: string) => { setSelected(new Set()); setWanted(id) }, [])

  // ─── Following and leading ─────────────────────────────────────────────────

  const leading = !!meta.me && meta.leader === meta.me
  const leader = leading ? null : (meta.people.find((person) => person.key === meta.leader) ?? null)
  const [strayed, setStrayed] = useState<string | null>(null)
  const following = !!leader && strayed !== leader.key
  const target = useRef<{ pageId: string; view: Box } | null>(null)
  const last = useRef<{ from: string; pageId: string; view: Box } | null>(null)
  const go = useCallback((to: { pageId: string; view: Box }) => {
    target.current = { pageId: to.pageId, view: to.view }
    setWanted((now) => (now === to.pageId ? now : to.pageId))
    surface.current?.show(to.view)
  }, [])
  useEffect(() => {
    link.onView = (view) => { last.current = view; if (following && view.from === leader.key) go(view) }
    if (following && last.current?.from === leader.key) go(last.current)
    if (!following) target.current = null
    return () => { link.onView = null }
  }, [following, go, leader?.key, link])
  /* Someone who's just come in needs telling where to look. */
  const crowd = meta.people.map((person) => person.key).join()
  useEffect(() => { if (leading && pageId && surface.current) link.sendView(pageId, surface.current.seen()) }, [crowd, leading, link, pageId])
  const stray = useCallback(() => { if (leader) setStrayed(leader.key) }, [leader])
  const move = (id: string) => { stray(); target.current = null; turnTo(id) }

  // ─── What you can do to what's selected ────────────────────────────────────

  const chosen = () => (pageId ? (link.items(pageId) ?? []).filter((item) => selected.has(item.id)) : [])
  const remove = () => { if (pageId) { link.change(pageId, chosen(), []); setSelected(new Set()) } }
  const copy = () => {
    if (!pageId) return
    const z = link.above(pageId)
    const made = chosen().map((item, i) => ({ ...shifted(item, { k: 1, from: { x: 0, y: 0 }, dx: 30, dy: 30 }), id: crypto.randomUUID(), z: z + i }))
    link.change(pageId, [], made)
    setSelected(new Set(made.map((item) => item.id)))
  }
  const recolour = (colour: string) => {
    if (!pageId) return
    const before = chosen().filter((item) => item.kind !== 'picture')
    link.change(pageId, before, before.map((item) => ({ ...item, data: { ...item.data, c: colour } }) as Item))
    redraw((n) => n + 1)
  }
  const nudge = (dx: number, dy: number) => { if (pageId) { const before = chosen(); link.change(pageId, before, before.map((item) => shifted(item, { k: 1, from: { x: 0, y: 0 }, dx, dy }))) } }
  const back = (redo: boolean) => {
    surface.current?.finish()
    const where = redo ? link.redo() : link.undo()
    if (where && where !== pageId) move(where)
  }

  const pictureInput = useRef<HTMLInputElement>(null)
  const addPictures = async (files: File[], place?: Point) => {
    const images = files.filter((file) => file.type.startsWith('image/')).slice(0, 8)
    if (!pageId) return
    if (!images.length) return setNote('Only pictures can go on a page. For a document, take a screenshot of the part you need and paste it.')
    setAdding(true)
    setNote(null)
    try {
      const area = surface.current?.seen() ?? { x: 0, y: 0, w: PAGE.width, h: PAGE.height }
      const middle = place ?? { x: area.x + area.w / 2, y: area.y + area.h / 2 }
      const ids: string[] = []
      for (const [i, image] of images.entries()) {
        const { file, width, height } = await sendPicture(roomId, boardId, image)
        const k = Math.min((area.w * 0.6) / width, (area.h * 0.7) / height, 1.5)
        const w = Math.round(width * k), h = Math.round(height * k)
        const item: Item = { id: crypto.randomUUID(), z: link.above(pageId), kind: 'picture', data: { file, w, h, x: Math.round(middle.x - w / 2 + i * 40), y: Math.round(middle.y - h / 2 + i * 40) } }
        link.change(pageId, [], [item])
        ids.push(item.id)
      }
      setTool('select')
      setSelected(new Set(ids))
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'That picture didn’t make it. Try again.')
    } finally { setAdding(false) }
  }

  const savePicture = () => {
    if (!page) return
    surface.current?.finish()
    const canvas = document.createElement('canvas')
    canvas.width = PAGE.width * 2
    canvas.height = PAGE.height * 2
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(2, 2)
    drawPage(ctx, { paper: page.paper, items: link.items(page.id) ?? [], dark: meta.dark, picture: pictures?.get ?? (() => null), scale: 2 })
    canvas.toBlob((blob) => {
      if (!blob) return setNote('This browser couldn’t save the page.')
      const href = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.download = `${meta.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Whiteboard'}, page ${at + 1}.png`
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(href), 10_000)
    }, 'image/png')
  }

  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined)
  keys.current = (event) => {
    const on = event.target
    if (event.defaultPrevented || (on instanceof HTMLElement && on.closest('input, textarea, select, [contenteditable], [role="menu"], [role="dialog"]'))) return
    const mod = event.metaKey || event.ctrlKey
    const letter = event.key.toLowerCase()
    const did = () => { event.preventDefault(); event.stopPropagation() }
    if (event.key === 'Escape' && surface.current?.finish()) did()
    else if (mod && letter === 'z') { did(); back(event.shiftKey) }
    else if (mod && letter === 'y') { did(); back(true) }
    else if (mod && letter === 'a' && tool === 'select' && pageId) { did(); setSelected(new Set((link.items(pageId) ?? []).map((item) => item.id))) }
    else if (!selected.size) return
    else if (event.key === 'Escape') { did(); setSelected(new Set()) }
    else if (event.key === 'Delete' || event.key === 'Backspace') { did(); remove() }
    else if (mod && letter === 'd') { did(); copy() }
    else if (event.key.startsWith('Arrow') && !(on instanceof HTMLElement && on.closest('button'))) {
      did()
      const far = event.shiftKey ? 40 : 8
      nudge(event.key === 'ArrowLeft' ? -far : event.key === 'ArrowRight' ? far : 0, event.key === 'ArrowUp' ? -far : event.key === 'ArrowDown' ? far : 0)
    }
  }
  const paste = useRef<(event: ClipboardEvent) => void>(() => undefined)
  paste.current = (event) => {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea')) return
    const files = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'))
    if (files.length) { event.preventDefault(); void addPictures(files) }
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event)
    const onPaste = (event: ClipboardEvent) => paste.current(event)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('paste', onPaste)
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('paste', onPaste) }
  }, [])
  /* The browser asks before you close the tab on something that hasn't been saved. */
  useEffect(() => {
    if (!meta.saving) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [meta.saving])

  const pick = (next: Tool) => { surface.current?.finish(); setTool(next); if (next !== 'select') setSelected(new Set()) }
  const style = (change: Partial<{ colour: string; width: number }>) => { if (styled(tool)) setKit((now) => ({ ...now, styles: { ...now.styles, [tool]: { ...now.styles[tool], ...change } } })) }

  if (meta.status === 'gone') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="title title-l">This whiteboard has been deleted</p>
        <button type="button" onClick={onClose} className="btn study-main">Back to the whiteboards</button>
      </div>
    )
  }
  if (!page || !pageId) return <><div className="p-3"><button type="button" onClick={onClose} className="btn btn-quiet px-3!"><ArrowLeft aria-hidden className="size-5" /> Whiteboards</button></div><CovenLoader mood="content" line={meta.connected ? undefined : 'Waiting for your connection'} className="flex-1" /></>

  const picked = selected.size > 0
  const others = meta.people.filter((person) => person.key !== meta.me)
  const problem = note ?? meta.problem
  const history = <><Key label="Undo" disabled={!meta.canUndo} onClick={() => back(false)} icon={Undo2} /><Key label="Redo" disabled={!meta.canRedo} onClick={() => back(true)} icon={Redo2} /></>
  return (
    <>
      <header className="flex shrink-0 items-center gap-1.5 px-2 pb-2 pt-2.5 sm:gap-2 sm:px-4 sm:pt-3">
        <button type="button" onClick={onClose} aria-label="Back to the whiteboards" title="Back to the whiteboards" className="btn btn-icon btn-quiet"><ArrowLeft aria-hidden className="size-5.5" /></button>
        <TitleField title={meta.title} onRename={(title) => void link.edit({ title })} />
        {!meta.connected
          ? <span role="status" className="flex shrink-0 items-center gap-2 text-mist"><CloudOff aria-hidden className="size-5" /><span className="max-sm:sr-only">Offline. It’ll save when you’re back.</span></span>
          : <Saved saving={meta.saving} />}
        <span className="flex-1" />
        <People people={others} pages={meta.pages} onGo={(person) => person.pageId && move(person.pageId)} />
        <button type="button" onClick={() => link.lead(!leading)} aria-pressed={leading} title={leading ? 'Stop bringing everyone along' : 'Everyone else sees the page you’re on, and the part you’re looking at'} className={cn('btn max-sm:size-[2.65rem] max-sm:px-0', leading && 'btn-ink')}><Presentation aria-hidden className="size-5" /><span className="max-sm:sr-only">{leading ? 'Stop presenting' : 'Present'}</span></button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger aria-label="Paper and more" title="Paper and more" className="btn btn-icon btn-quiet"><MoreHorizontal aria-hidden className="size-5.5" /></DropdownMenu.Trigger>
          <DropdownMenu.Portal container={room.current}>
            <DropdownMenu.Content align="end" sideOffset={8} className={menuBox}>
              <DropdownMenu.Label className="px-3 pb-1 pt-1.5 text-dusk">This page’s paper</DropdownMenu.Label>
              <DropdownMenu.RadioGroup value={page.paper} onValueChange={(paper) => void link.setPaper(pageId, paper as Paper)}>
                {PAPERS.map(([id, label]) => <DropdownMenu.RadioItem key={id} value={id} onSelect={(event) => event.preventDefault()} className={cn(menuItem, "justify-between data-[state=checked]:after:content-['✓']")}>{label}</DropdownMenu.RadioItem>)}
              </DropdownMenu.RadioGroup>
              <DropdownMenu.Separator className="hair my-1.5" />
              <DropdownMenu.CheckboxItem checked={meta.dark} onCheckedChange={(dark) => void link.edit({ dark: !!dark })} onSelect={(event) => event.preventDefault()} className={cn(menuItem, "justify-between data-[state=checked]:after:content-['✓']")}>Blackboard</DropdownMenu.CheckboxItem>
              <DropdownMenu.Separator className="hair my-1.5" />
              <DropdownMenu.Item onSelect={savePicture} className={menuItem}>Save this page as a picture</DropdownMenu.Item>
              <RemovePage only={meta.pages.length < 2} number={at + 1} onRemove={() => void link.removePage(pageId)} />
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <button type="button" onClick={toggleFull} aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} className="btn btn-icon btn-quiet">{full ? <Minimize aria-hidden className="size-5" /> : <Maximize aria-hidden className="size-5" />}</button>
      </header>

      {problem && (
        <p role="alert" className="mx-3 mb-2 flex shrink-0 items-center gap-3 rounded-[0.9rem] bg-[var(--study-bad-soft)] py-1.5 pl-4 pr-1.5 text-[var(--study-bad)] sm:mx-5">
          <span className="min-w-0 flex-1">{problem}</span>
          <button type="button" onClick={() => { setNote(null); link.clearProblem() }} className="btn btn-small btn-quiet">OK</button>
        </p>
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <Surface
          link={link} pageId={pageId} paper={page.paper} dark={meta.dark} hand={hand} picture={pictures?.get ?? nothing}
          selected={selected} setSelected={setSelected} handle={surface} leading={leading} target={target}
          onMoved={stray} onZoom={setTimes}
          onPicked={(item) => { if (item.kind === 'text') { setTool('text'); setKit((now) => ({ ...now, styles: { ...now.styles, text: { colour: item.data.c, width: item.data.size } } })) } }}
          onFiles={(files, place) => void addPictures(files, place)}
        />
        {leader && (
          <p role="status" className="arrive absolute left-1/2 top-2 z-10 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[0.8rem] bg-deep py-1 pl-3.5 pr-1 shadow-[0_0.6rem_1.6rem_-0.6rem_#000,0_0_0_1px_var(--color-line)]">
            <span className="min-w-0 truncate">{following ? `Following ${leader.name}` : `${leader.name} is presenting`}</span>
            {following ? <button type="button" onClick={stray} className="btn btn-small btn-quiet">Look around</button>
              : <button type="button" onClick={() => setStrayed(null)} className="btn btn-small btn-ink">Follow</button>}
          </p>
        )}
        {times > 1.02 && !following && (
          <button type="button" onClick={() => surface.current?.fit()} className="btn btn-small absolute bottom-14 left-2 z-10 sm:left-4 lg:bottom-2" title="Show the whole page"><span className="tabular-nums">{Math.round(times * 100)}%</span> Whole page</button>
        )}
        <div className="absolute bottom-2 left-2 z-10 flex rounded-[0.75rem] bg-elevated sm:left-4 lg:hidden">{history}</div>
        <nav aria-label="Pages" className="absolute bottom-2 right-2 z-10 flex items-center rounded-[0.75rem] bg-elevated sm:right-4">
          {meta.pages.length > 1 && <>
            <button type="button" disabled={at === 0} onClick={() => move(meta.pages[at - 1]!.id)} aria-label="Previous page" className="btn btn-icon btn-quiet size-10 min-h-10"><ChevronLeft aria-hidden className="size-5" /></button>
            <span aria-live="polite" className="min-w-12 text-center font-semibold tabular-nums"><span className="sr-only">Page </span>{at + 1} / {meta.pages.length}</span>
            <button type="button" disabled={at === meta.pages.length - 1} onClick={() => move(meta.pages[at + 1]!.id)} aria-label="Next page" className="btn btn-icon btn-quiet size-10 min-h-10"><ChevronRight aria-hidden className="size-5" /></button>
          </>}
          <button type="button" onClick={() => void link.addPage(pageId).then((added) => added && move(added))} className={cn('btn btn-quiet min-h-10', meta.pages.length > 1 ? 'size-10 px-0' : 'px-3')} title="Add a page after this one"><Plus aria-hidden className="size-5" /><span className={cn(meta.pages.length > 1 && 'sr-only')}>Add a page</span></button>
        </nav>
      </div>

      {/* `data-hand`: pressing anything in here doesn't end the words you're typing. */}
      <div data-hand className="flex shrink-0 flex-col items-center gap-1.5 px-2 pb-2.5 pt-2 lg:flex-row lg:justify-center lg:gap-4">
        <div className="hidden items-center gap-1 lg:flex">{history}</div>
        <div className="flex min-h-11 items-center gap-1 lg:hidden">{options()}</div>
        <div role="toolbar" aria-label="Tools" className="flex items-center gap-0.5 rounded-[0.95rem] bg-deep p-1 sm:gap-1">
          {TOOLS.map(({ id, label, icon }) => <Key key={id} label={label} on={tool === id} onClick={() => pick(id)} icon={icon} />)}
          <Key label="Add a picture" disabled={adding} onClick={() => pictureInput.current?.click()} icon={ImagePlus}>{adding && <Spinner className="size-5" />}</Key>
        </div>
        <div className="hidden min-h-11 min-w-[19rem] items-center gap-1 lg:flex">{options()}</div>
        <input ref={pictureInput} type="file" accept="image/*" multiple hidden onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ''; if (files.length) void addPictures(files) }} />
      </div>
    </>
  )

  /** What the tool you're holding can be set to. */
  function options(): ReactNode {
    if (tool === 'select') {
      if (!picked) return <span className="px-1 text-mist">Tap something, or draw round it</span>
      const same = chosen().filter((item) => item.kind !== 'picture')
      return (
        <>
          {same.length > 0 && <Swatches colours={INKS} value={same.every((item) => (item.data as { c: string }).c === (same[0]!.data as { c: string }).c) ? (same[0]!.data as { c: string }).c : ''} onPick={recolour} dark={meta.dark} />}
          <Key label="Duplicate" onClick={copy} icon={Copy} />
          <Key label="Delete" onClick={remove} icon={Trash2} />
        </>
      )
    }
    if (tool === 'rubber') return <span className="px-1 text-mist">Drag over ink to rub it out</span>
    if (tool === 'pointer') return <span className="px-1 text-mist">Everyone sees where you point</span>
    const { colour, width } = kit.styles[tool as Styled]
    return (
      <>
        <Swatches colours={tool === 'marker' ? MARKERS : INKS} value={colour} onPick={(next) => style({ colour: next })} dark={meta.dark} />
        <span aria-hidden className="mx-0.5 h-6 w-px bg-line sm:mx-1.5" />
        {tool === 'shape' ? (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label="Shape and thickness" title="Shape and thickness" className="btn btn-small px-2.5!">{(() => { const Icon = SHAPES.find((one) => one.id === kit.shape)!.icon; return <Icon aria-hidden className="size-5" /> })()}{SHAPES.find((one) => one.id === kit.shape)!.label}</DropdownMenu.Trigger>
            <DropdownMenu.Portal container={room.current}>
              <DropdownMenu.Content side="top" sideOffset={8} className={cn(menuBox, 'min-w-44')}>
                <DropdownMenu.RadioGroup value={kit.shape} onValueChange={(shape) => setKit((now) => ({ ...now, shape: shape as ShapeKind }))}>
                  {SHAPES.map(({ id, label, icon: Icon }) => <DropdownMenu.RadioItem key={id} value={id} className={cn(menuItem, "data-[state=checked]:after:ml-auto data-[state=checked]:after:content-['✓']")}><Icon aria-hidden className="size-5" /> {label}</DropdownMenu.RadioItem>)}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="hair my-1.5" />
                <DropdownMenu.RadioGroup value={String(width)} onValueChange={(next) => style({ width: Number(next) })}>
                  {WIDTHS.shape.map((one, i) => <DropdownMenu.RadioItem key={one} value={String(one)} className={cn(menuItem, "data-[state=checked]:after:ml-auto data-[state=checked]:after:content-['✓']")}><span aria-hidden className="w-5 rounded-full bg-current" style={{ height: 2 + i * 2 }} /> {['Thin', 'Medium', 'Thick'][i]}</DropdownMenu.RadioItem>)}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : (
          <span role="group" aria-label="Size" className="flex">
            {WIDTHS[tool as Styled].map((one, i) => (
              <button key={one} type="button" onClick={() => style({ width: one })} aria-pressed={width === one} aria-label={['Small', 'Medium', 'Large'][i]} title={['Small', 'Medium', 'Large'][i]} className={cn('grid size-9 place-items-center rounded-[0.6rem] transition-colors sm:size-10', width === one ? 'bg-elevated' : 'text-mist hover:text-chalk')}>
                {tool === 'text' ? <span aria-hidden className="font-bold leading-none" style={{ fontSize: `${0.85 + i * 0.28}rem` }}>A</span> : <span aria-hidden className="rounded-full bg-current" style={{ width: 6 + i * 5, height: 6 + i * 5 }} />}
              </button>
            ))}
          </span>
        )}
      </>
    )
  }
}

const nothing = () => null

function Key({ label, icon: Icon, on, disabled, onClick, children }: { label: string; icon: LucideIcon; on?: boolean; disabled?: boolean; onClick: () => void; children?: ReactNode }) {
  return <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} aria-label={label} title={label} className={cn('btn btn-icon btn-quiet size-10 min-h-10 sm:size-11 sm:min-h-11', on && 'btn-ink bg-chalk! text-void!')}>{children || <Icon aria-hidden className="size-5" />}</button>
}

function Swatches({ colours, value, onPick, dark }: { colours: [string, string][]; value: string; onPick: (colour: string) => void; dark: boolean }) {
  return (
    <span role="group" aria-label="Colour" className="flex">
      {colours.map(([colour, label]) => (
        <button key={colour} type="button" onClick={() => onPick(colour)} aria-pressed={value === colour} aria-label={colour === 'ink' ? (dark ? 'White' : 'Black') : label} title={colour === 'ink' ? (dark ? 'White' : 'Black') : label} className="grid h-10 w-8 place-items-center sm:w-9">
          <span aria-hidden className={cn('size-6 rounded-full transition-transform', value === colour ? 'scale-100 ring-2 ring-chalk ring-offset-2 ring-offset-void' : 'scale-90')} style={{ background: colourOf(colour, dark), boxShadow: value === colour ? undefined : '0 0 0 1px color-mix(in oklab, var(--color-chalk) 35%, transparent)' }} />
        </button>
      ))}
    </span>
  )
}

/** Quick saves go by unmentioned; only one that's taking its time says so. */
function Saved({ saving }: { saving: boolean }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!saving) return setSlow(false)
    const timer = setTimeout(() => setSlow(true), 1200)
    return () => clearTimeout(timer)
  }, [saving])
  return <span role="status" className="shrink-0 text-dusk max-sm:sr-only">{slow ? 'Saving…' : 'Saved'}</span>
}

function TitleField({ title, onRename }: { title: string; onRename: (title: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const drop = useRef(false)
  return (
    <span className="relative inline-grid min-w-0 max-w-[24rem]">
      {/* Takes the width of what's written in it. */}
      <span aria-hidden className="title title-s invisible col-start-1 row-start-1 overflow-hidden whitespace-pre px-2 py-2.5">{(draft ?? title) || ' '}</span>
      <input
        value={draft ?? title}
        aria-label="Name of this whiteboard"
        maxLength={120}
        size={1}
        onFocus={() => setDraft(title)}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); drop.current = true; event.currentTarget.blur() }
        }}
        onBlur={() => {
          const next = draft?.trim()
          if (next && next !== title && !drop.current) onRename(next)
          drop.current = false
          setDraft(null)
        }}
        className="title title-s col-start-1 row-start-1 w-full min-w-0 text-ellipsis rounded-[0.6rem] bg-transparent px-2 py-2.5 outline-none transition-colors hover:bg-elevated focus:bg-elevated"
      />
    </span>
  )
}

/** Who else is here. Press one to go to the page they're on. */
function People({ people, pages, onGo }: { people: Person[]; pages: { id: string }[]; onGo: (person: Person) => void }) {
  const each = [...new Map(people.map((person) => [person.userId, person])).values()]
  if (!each.length) return null
  return (
    <ul aria-label="Also here" className="flex shrink-0 items-center -space-x-1.5">
      {each.slice(0, 4).map((person) => {
        const on = pages.findIndex((page) => page.id === person.pageId) + 1
        const says = on ? `${person.name} is on page ${on}. Go there` : person.name
        return <li key={person.userId}><button type="button" onClick={() => onGo(person)} aria-label={says} title={says} className="block rounded-[28%] transition-transform hover:-translate-y-0.5" style={{ boxShadow: `0 0 0 2px ${tintOf(person.userId)}` }}><FaceOf id={person.userId} className="block size-8" /></button></li>
      })}
      {each.length > 4 && <li className="pl-3 font-semibold text-mist">+{each.length - 4}</li>}
    </ul>
  )
}

/** Everything on the page goes with it, for everyone, so it's asked twice. */
function RemovePage({ only, number, onRemove }: { only: boolean; number: number; onRemove: () => void }) {
  const [sure, setSure] = useState(false)
  if (only) return null
  return <DropdownMenu.Item onSelect={(event) => { if (sure) onRemove(); else { event.preventDefault(); setSure(true) } }} className={cn(menuItem, 'text-[var(--study-bad)]')}><FileX2 aria-hidden className="size-5" />{sure ? 'Yes, delete it for everyone' : `Delete page ${number}`}</DropdownMenu.Item>
}
