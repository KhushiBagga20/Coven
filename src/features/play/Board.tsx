import { useEffect, useRef } from 'react'

import { SUIT_ORDER, SUITS } from '@/features/deck/inks'
import { cn } from '@/lib/utils'

const SQUARE = 72
const TRAIL = 14

/**
 * A chessboard under everything, and the squares you cross light up behind you.
 *
 * The board itself is one CSS gradient. Only the trail is real elements, a
 * handful of them used in turn, so crossing the page costs almost nothing.
 */
export function Board({ className, live = true }: { className?: string; live?: boolean }) {
  const board = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const node = board.current
    if (!live || !node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const squares = [...node.children] as HTMLElement[]
    let next = 0
    let last = ''
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const box = node.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return
      const column = Math.floor((event.clientX - box.left) / SQUARE)
      const row = Math.floor((event.clientY - box.top) / SQUARE)
      const at = `${column},${row}`
      if (at === last) return
      last = at
      const square = squares[next]!
      next = (next + 1) % squares.length
      square.style.translate = `${column * SQUARE}px ${row * SQUARE}px`
      square.style.background = SUITS[SUIT_ORDER[(column + row * 3) % SUIT_ORDER.length]!].ink
      square.getAnimations().forEach((animation) => animation.cancel())
      square.animate([{ opacity: 0.85, scale: 1 }, { opacity: 0, scale: 0.72 }], { duration: 1100, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [live])

  return (
    <span aria-hidden ref={board} className={cn('board pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}>
      {live && Array.from({ length: TRAIL }, (_, i) => <span key={i} className="absolute left-0 top-0 size-18 rounded-lg opacity-0" />)}
    </span>
  )
}
