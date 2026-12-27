import { FaceOf } from '@/features/people/Face'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2, MicOff, Minimize2, PictureInPicture2, UsersRound, Video, VideoOff, WifiOff, X } from 'lucide-react'

import { WatchCallWindow } from './WatchCallWindow'

import { cn } from '@/lib/utils'

/**
 * One face, lifted out of the panel and floated over everything.
 *
 * The panel's grid is for seeing that people are there. This is for actually
 * watching one of them — during a film, a game, or with the panel shut
 * entirely — so it lives above the whole screen rather than inside any one
 * activity, and it is the only piece of call UI that outlives the panel.
 *
 * Rendered into `document.body` rather than in place. The dashboard's root is
 * an animated element with `overflow: hidden`, and an ancestor carrying a
 * transform becomes the containing block for anything `fixed` inside it — so
 * left where it is declared, this window would be positioned against that
 * element and clipped by it rather than floating over the whole app. A portal
 * takes it out of that entirely, which is what makes "above everything, in
 * every section" a structural guarantee instead of a coincidence of z-index.
 *
 * Dragging is written straight to the element's transform rather than through
 * state. A pointermove fires far more often than React can usefully re-render,
 * and putting a component tree between the finger and the pixels is what makes
 * a dragged window feel like it is being towed. State is only touched when the
 * drag ends, which is also the only moment the position needs to be durable.
 */

/** Gap kept between the window and the edge of the screen, in px. */
const MARGIN = 16
/** How far a drag must travel before it counts as a drag and not a tap. */
const DRAG_SLOP = 4
/** Where it sits, as a corner. Free positions snap to the nearest of these. */
type Corner = 'tl' | 'tr' | 'bl' | 'br'

const STORE_KEY = 'syncroom.call.pip'

type Stored = { corner: Corner; width: number }

/** The smallest the tile may be dragged to, and the width it starts at. */
const MIN_WIDTH = 150
const DEFAULT_WIDTH = window.innerWidth < 768 ? 150 : 232
/** The tile keeps this shape however it is resized — the same one the video is cropped to. */
const ASPECT = 0.65

/**
 * Widest it can be right now: as wide as the screen allows, and no taller
 * than the screen either. "As big as you want" still has to fit on the page.
 */
function maxWidth() {
  return Math.max(
    MIN_WIDTH,
    Math.min(window.innerWidth - MARGIN * 2, (window.innerHeight - MARGIN * 2) / ASPECT),
  )
}

const clampWidth = (width: number) => Math.round(Math.min(Math.max(width, MIN_WIDTH), maxWidth()))

function readStored(): Stored {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored> & { large?: boolean }
      const corner = parsed.corner ?? 'br'
      /* An older save only knew "small" or "large". */
      const width = typeof parsed.width === 'number' ? parsed.width : parsed.large ? 320 : DEFAULT_WIDTH
      return { corner, width }
    }
  } catch {
    /* Private mode, or a value from an older shape. Defaults are fine. */
  }
  return { corner: 'br', width: DEFAULT_WIDTH }
}

/** Screen that is spoken for, in px: the panel on the right, the dock along the bottom. */
type Taken = { right: number; bottom: number }

/** An unseen strip as tall as the dock, and the song playing above it when there is one. */
function bottomStrip() {
  const strip = document.createElement('div')
  strip.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;height:calc(var(--tabs) + var(--song, 0rem))'
  document.body.append(strip)
  return strip
}

/**
 * Corner → pixel position for the current viewport and window size.
 *
 * Recomputed rather than stored, so rotating a phone or resizing a window
 * cannot leave the thing parked off-screen where it can never be recovered.
 */
function cornerToPoint(corner: Corner, width: number, height: number, taken: Taken) {
  const right = window.innerWidth - width - MARGIN - taken.right
  const bottom = window.innerHeight - height - MARGIN - taken.bottom
  return {
    x: corner === 'tl' || corner === 'bl' ? MARGIN : Math.max(MARGIN, right),
    y: corner === 'tl' || corner === 'tr' ? MARGIN : Math.max(MARGIN, bottom),
  }
}

/** Which corner a free position is closest to. */
function nearestCorner(x: number, y: number, width: number, height: number): Corner {
  const left = x + width / 2 < window.innerWidth / 2
  const top = y + height / 2 < window.innerHeight / 2
  return `${top ? 't' : 'b'}${left ? 'l' : 'r'}` as Corner
}

/**
 * The element currently being rendered, which is not always `document.body`.
 *
 * Going fullscreen does not resize an element, it renders that element's
 * subtree *and nothing else*. So a window portalled into the body is not
 * merely sitting behind the film — it is not drawn at all, which is exactly
 * why the face disappears the moment somebody expands the player and comes
 * back untouched when they leave. Following the fullscreen element keeps this
 * inside whichever subtree is actually on screen.
 *
 * Written against whatever stage happens to be fullscreen rather than against
 * Watch specifically: the next section to grow a fullscreen button gets this
 * for free instead of rediscovering the same disappearance.
 */
function fullscreenNode(): Element {
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? document.body
}

function useFullscreenHost(): Element {
  const [host, setHost] = useState<Element>(fullscreenNode)

  useEffect(() => {
    const settle = () => setHost(fullscreenNode())
    /* Once on mount as well: this can be mounted while something is already
       fullscreen, in which case no change event is ever coming. */
    settle()
    document.addEventListener('fullscreenchange', settle)
    document.addEventListener('webkitfullscreenchange', settle)
    return () => {
      document.removeEventListener('fullscreenchange', settle)
      document.removeEventListener('webkitfullscreenchange', settle)
    }
  }, [])

  return host
}

function watchPictureInPicture() {
  return (window as Window & {
    documentPictureInPicture?: {
      requestWindow(options: { width: number; height: number }): Promise<Window>
    }
  }).documentPictureInPicture
}

const floatKey = 'grid size-7.5 place-items-center rounded-full bg-press/80 text-bone transition-colors hover:bg-press'

export function FloatingCall({
  stream,
  name,
  personId,
  muted,
  cameraOff,
  failed = false,
  isSelf = false,
  onClose,
  onNext,
  camera,
  inset = 0,
  watchRoomId,
}: {
  stream: MediaStream | null
  name: string
  /** Whose face to show when there is no picture. */
  personId: string
  muted: boolean
  cameraOff: boolean
  failed?: boolean
  isSelf?: boolean
  onClose: () => void
  /** Round to the next face, when there is more than one to see. */
  onNext?: () => void
  /** Your own camera, so letting them see you doesn't mean opening the panel. */
  camera: { on: boolean; error: string | null; toggle: () => void }
  /** Rem taken by the panel on the right. */
  inset?: number
  watchRoomId: string | null
}) {
  const shell = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [watchWindow, setWatchWindow] = useState<Window | null>(null)
  const [openingWatchWindow, setOpeningWatchWindow] = useState(false)
  const [watchWindowFailed, setWatchWindowFailed] = useState(false)
  const openRequest = useRef(0)

  useEffect(() => {
    return () => { openRequest.current += 1 }
  }, [watchRoomId])

  useEffect(() => {
    if (!watchWindow) return
    const returnToPage = () => setWatchWindow(null)
    watchWindow.addEventListener('pagehide', returnToPage, { once: true })
    return () => {
      watchWindow.removeEventListener('pagehide', returnToPage)
      watchWindow.close()
    }
  }, [watchWindow, watchRoomId])

  useEffect(() => {
    setWatchWindow(null)
    setOpeningWatchWindow(false)
    setWatchWindowFailed(false)
  }, [watchRoomId])

  async function floatForWatch() {
    const pip = watchPictureInPicture()
    if (!pip || !watchRoomId || openingWatchWindow) return
    const request = ++openRequest.current
    setOpeningWatchWindow(true)
    setWatchWindowFailed(false)
    try {
      const target = await pip.requestWindow({ width: 300, height: 212 })
      if (openRequest.current === request) setWatchWindow(target)
      else target.close()
    } catch {
      if (openRequest.current === request) setWatchWindowFailed(true)
    } finally {
      if (openRequest.current === request) setOpeningWatchWindow(false)
    }
  }

  /* Where this is allowed to be drawn right now. Changing it re-parents the
     window, which is a remount — see the two effects that depend on it. */
  const host = useFullscreenHost()

  const [stored, setStored] = useState<Stored>(readStored)
  const width = clampWidth(stored.width)
  const large = width >= 300
  /* Too small for the corner grip and the keys to share a row: Enlarge does its job instead. */
  const roomy = width >= 220

  /* Kept in a ref as well, because the pointer handlers below run outside the
     render cycle and must not close over a stale position. */
  const point = useRef({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  /* True while the corner handle is held, for the same no-transition reason as dragging. */
  const [resizing, setResizing] = useState(false)

  const size = { width, height: Math.round(width * ASPECT) }

  /* A film on the whole screen has no dock or panel to keep clear of. */
  const strip = useRef<HTMLDivElement | null>(null)
  const taken = useCallback((): Taken => host === document.body
    ? { right: inset * parseFloat(getComputedStyle(document.documentElement).fontSize), bottom: strip.current?.offsetHeight ?? 0 }
    : { right: 0, bottom: 0 }, [host, inset])

  const place = useCallback(
    (x: number, y: number) => {
      point.current = { x, y }
      const node = shell.current
      if (node) node.style.transform = `translate3d(${x}px, ${y}px, 0)`
    },
    [],
  )

  /* Position on mount and whenever the size or the viewport changes. Layout
     effect so it is never painted at the origin first. */
  useLayoutEffect(() => {
    const bottom = bottomStrip()
    strip.current = bottom
    const settle = () => {
      const { x, y } = cornerToPoint(stored.corner, size.width, size.height, taken())
      const node = shell.current
      /* A window that has just appeared starts in its corner. Measuring the
         dock makes the browser settle its styles first, and it would otherwise
         glide there from the top left. */
      const fresh = !!node && !node.style.transform
      if (fresh) node.style.transition = 'none'
      place(x, y)
      if (fresh) {
        void node.offsetWidth
        node.style.transition = ''
      }
    }
    settle()
    /* A song starting raises the floor, and stopping lowers it. */
    const floor = new ResizeObserver(settle)
    floor.observe(bottom)
    window.addEventListener('resize', settle)
    window.addEventListener('orientationchange', settle)
    return () => {
      floor.disconnect()
      bottom.remove()
      window.removeEventListener('resize', settle)
      window.removeEventListener('orientationchange', settle)
    }
    /* `host` for the same reason as the stream below: the replacement node
       carries no transform, so it would otherwise paint at the origin. */
  }, [stored.corner, size.width, size.height, place, taken, watchWindow])

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(stored))
    } catch {
      /* Nothing to recover — it just will not be remembered next time. */
    }
  }, [stored])

  /* `host` is in here because re-parenting the portal throws the old <video>
     away and mounts a fresh one. The stream has not changed, so without it
     this never re-runs and the new element plays nothing — a black rectangle
     with the camera plainly on. */
  useEffect(() => {
    if (video.current && video.current.srcObject !== stream) {
      video.current.srcObject = stream
    }
  }, [stream, host, watchWindow])

  /* Escape closes it, but only from inside: it arrives by itself now, so
     dismissing something else must not take the face away too. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement && !watchWindow && shell.current?.contains(document.activeElement)) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, watchWindow])

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    /* Left button or touch only — a right-click drag is not a gesture anyone
       means, and it would swallow the context menu. */
    if (event.button !== 0) return
    const node = shell.current
    if (!node) return

    const startX = event.clientX
    const startY = event.clientY
    const origin = { ...point.current }
    let moved = false

    node.setPointerCapture(event.pointerId)

    const onMove = (move: PointerEvent) => {
      const dx = move.clientX - startX
      const dy = move.clientY - startY
      if (!moved && Math.hypot(dx, dy) < DRAG_SLOP) return
      if (!moved) {
        moved = true
        setDragging(true)
      }
      /* Clamped every frame rather than on release, so it can never be towed
         off the edge and left there. */
      const x = Math.min(
        Math.max(MARGIN, origin.x + dx),
        Math.max(MARGIN, window.innerWidth - size.width - MARGIN),
      )
      const y = Math.min(
        Math.max(MARGIN, origin.y + dy),
        Math.max(MARGIN, window.innerHeight - size.height - MARGIN),
      )
      place(x, y)
    }

    const onUp = () => {
      node.releasePointerCapture(event.pointerId)
      node.removeEventListener('pointermove', onMove)
      node.removeEventListener('pointerup', onUp)
      node.removeEventListener('pointercancel', onUp)
      if (!moved) return
      setDragging(false)
      /* Snap. A window left at an arbitrary offset reads as dropped rather
         than placed, and drifts further from an edge with every move. */
      const corner = nearestCorner(point.current.x, point.current.y, size.width, size.height)
      setStored((current) => ({ ...current, corner }))
    }

    node.addEventListener('pointermove', onMove)
    node.addEventListener('pointerup', onUp)
    node.addEventListener('pointercancel', onUp)
  }

  /*
   * Resizing from the corner furthest from where it is parked.
   *
   * The tile is anchored to a screen corner, so the opposite corner is the one
   * with room to grow into — dragging it outward makes the tile bigger while
   * the anchored corner stays exactly where it is. Written straight to the
   * element like the drag is, and committed to state only on release.
   */
  const onResizeDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    const handle = event.currentTarget
    const node = shell.current
    if (!node) return

    const startX = event.clientX
    const startY = event.clientY
    const startWidth = width
    const growsLeft = stored.corner.endsWith('r')
    const growsUp = stored.corner.startsWith('b')
    let latest = startWidth

    handle.setPointerCapture(event.pointerId)
    setResizing(true)

    const onMove = (move: PointerEvent) => {
      const dx = (move.clientX - startX) * (growsLeft ? -1 : 1)
      const dy = (move.clientY - startY) * (growsUp ? -1 : 1)
      /* Whichever of the two motions asks for more wins, so a diagonal pull
         feels like pulling the corner rather than choosing an axis. */
      latest = clampWidth(startWidth + Math.max(dx, dy / ASPECT))
      const height = Math.round(latest * ASPECT)
      node.style.width = `${latest}px`
      node.style.height = `${height}px`
      const { x, y } = cornerToPoint(stored.corner, latest, height, taken())
      place(x, y)
    }

    const onUp = () => {
      handle.releasePointerCapture(event.pointerId)
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      setResizing(false)
      setStored((current) => ({ ...current, width: latest }))
    }

    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }

  /* The same thing from the keyboard: + and − on the handle. */
  const onResizeKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const grow = ['+', '=', 'ArrowUp', 'ArrowRight'].includes(event.key)
    const shrink = ['-', '_', 'ArrowDown', 'ArrowLeft'].includes(event.key)
    if (!grow && !shrink) return
    event.preventDefault()
    event.stopPropagation()
    setStored((current) => ({ ...current, width: clampWidth(current.width * (grow ? 1.12 : 1 / 1.12)) }))
  }

  /* Arrow keys move it corner to corner for anyone not using a pointer. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    const map: Record<string, Corner> = {
      ArrowLeft: stored.corner.startsWith('t') ? 'tl' : 'bl',
      ArrowRight: stored.corner.startsWith('t') ? 'tr' : 'br',
      ArrowUp: stored.corner.endsWith('l') ? 'tl' : 'tr',
      ArrowDown: stored.corner.endsWith('l') ? 'bl' : 'br',
    }
    const next = map[event.key]
    if (!next) return
    event.preventDefault()
    setStored((current) => ({ ...current, corner: next }))
  }

  const live = !!stream && !cameraOff && !failed

  if (watchWindow && watchRoomId) {
    return <WatchCallWindow target={watchWindow} roomId={watchRoomId} stream={stream}
      live={live} isSelf={isSelf} name={isSelf ? 'You' : name} />
  }

  return createPortal(
    <div
      ref={shell}
      role="dialog"
      data-floating-call
      aria-label={`${isSelf ? 'You' : name}, floating video`}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      style={{ width: size.width, height: size.height }}
      className={cn(
        'group fixed left-0 top-0 z-[140] [:root:has(.stage-fill)_&]:z-[149] overflow-hidden rounded-[1rem] border-[0.3rem] border-bone bg-deep text-chalk shadow-[0_1rem_1.8rem_-0.6rem_#000] outline-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chalk',
        /* No transition while dragging — the finger is the animation. It is
           only wanted for the snap afterwards, and for resizing. */
        dragging || resizing
          ? 'cursor-grabbing touch-none select-none'
          : 'cursor-grab touch-none select-none transition-[width,height,transform] duration-300 ease-glass',
      )}
    >
      <video
        ref={video}
        autoPlay
        playsInline
        /* Picture only — the sound comes from CallAudio. */
        muted
        className={cn(
          'pointer-events-none size-full object-cover',
          isSelf && '-scale-x-100',
          !live && 'invisible',
        )}
      />

      {!live && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          {failed ? (
            <span className="flex flex-col items-center gap-1.5 px-2 text-center">
              <WifiOff aria-hidden className="size-5 text-signal-bright" />
              <span className="text-[0.95rem] leading-tight text-signal-bright">
                Couldn't connect
              </span>
            </span>
          ) : (
            <FaceOf id={personId} className="size-16" />
          )}
        </div>
      )}

      {/* Controls ride above the video and stop drags of their own, so a tap
          on the close button is never read as the start of a move. */}
      <div className={cn('absolute inset-x-0 top-0 flex justify-end opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100', roomy ? 'gap-1 p-1.5' : 'gap-0.5 p-1', roomy && stored.corner === 'br' && 'pl-9', roomy && stored.corner === 'bl' && 'pr-9')}>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={camera.toggle}
          aria-pressed={camera.on}
          aria-label={camera.on ? 'Turn your camera off' : 'Turn your camera on'}
          title={camera.on ? 'Turn your camera off' : 'Turn your camera on'}
          className={cn(floatKey, 'mr-auto', !camera.on && 'bg-hearts hover:bg-hearts')}
        >
          {camera.on ? <Video aria-hidden className="size-4" /> : <VideoOff aria-hidden className="size-4" />}
        </button>
        {onNext && (
          <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={onNext} aria-label="Next face" title="Next face" className={floatKey}>
            <UsersRound aria-hidden className="size-4" />
          </button>
        )}
        {watchRoomId && watchPictureInPicture() && (
          <button
            type="button"
            aria-label="Float call for this watch party"
            title="Float call for this watch party"
            disabled={openingWatchWindow}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => void floatForWatch()}
            className={floatKey}
          >
            <PictureInPicture2 aria-hidden className="size-4" />
          </button>
        )}
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setStored((current) => ({ ...current, width: clampWidth(current.width < 300 ? 360 : DEFAULT_WIDTH) }))}
          aria-label={large ? 'Shrink' : 'Enlarge'}
          className={floatKey}
        >
          {large ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}
        </button>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onClose}
          aria-label="Close floating video"
          className={floatKey}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      {/* The grip sits on the corner away from the screen edge it is parked
          against, which is the one direction it can grow in. */}
      {roomy && <button
        type="button"
        onPointerDown={onResizeDown}
        onKeyDown={onResizeKey}
        aria-label="Resize video. Drag the corner, or press plus and minus."
        title="Drag to resize"
        className={cn(
          'absolute grid size-7 place-items-center rounded-full text-chalk/80 opacity-0 outline-none transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-signal group-hover:opacity-100 [@media(hover:none)]:opacity-100',
          stored.corner.startsWith('b') ? 'top-1' : 'bottom-1',
          stored.corner.endsWith('r') ? 'left-1' : 'right-1',
          /* Diagonal cursor that matches which corner it is. */
          (stored.corner === 'br' || stored.corner === 'tl') ? 'cursor-nwse-resize' : 'cursor-nesw-resize',
          resizing && 'opacity-100',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'block size-4.5 border-chalk/90',
            stored.corner === 'br' && 'rounded-tl-md border-l-2 border-t-2',
            stored.corner === 'bl' && 'rounded-tr-md border-r-2 border-t-2',
            stored.corner === 'tr' && 'rounded-bl-md border-b-2 border-l-2',
            stored.corner === 'tl' && 'rounded-br-md border-b-2 border-r-2',
          )}
        />
      </button>}

      {(watchWindowFailed || camera.error) && (
        <span role="status" className="absolute inset-x-1 top-11 rounded bg-black/85 p-1 text-center text-[0.95rem] text-chalk">
          {camera.error ?? 'Couldn’t open the floating window.'}
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-5">
        <span className="min-w-0 flex-1 truncate text-[0.95rem] font-medium text-chalk">
          {isSelf ? 'You' : name}
        </span>
        {muted && <MicOff aria-label="Muted" className="size-4.5 shrink-0 text-signal-bright" />}
        {cameraOff && !failed && (
          <VideoOff aria-label="Camera off" className="size-4.5 shrink-0 text-mist" />
        )}
      </div>
    </div>,
    host,
  )
}
