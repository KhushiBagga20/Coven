import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Check, MicOff } from 'lucide-react'

import { CourtChip } from '@/features/deck/CourtCard'
import { courtOf } from '@/features/deck/player'
import { characterFor, type Character } from '@/lib/characters'
import { SPRING } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { callName } from './helpers'
import { useSpeaking } from './hooks'
import type { SeatView } from './types'

export function Portrait({ name, character, className }: { name: string; character?: Character; className?: string }) {
  return (
    <div className={cn('relative grid place-items-center overflow-hidden', className)}>
      <CourtChip court={courtOf((character ?? characterFor(name)).card)} className="size-full" />
    </div>
  )
}

/** The camera, for a seat: their picture if it's on. */
export type Media = { stream: MediaStream | null; cameraOff: boolean; muted: boolean; onCall: boolean }

/**
 * Somebody at the table: a picture, a name, and one line about them.
 *
 * Everything there is to say about a person goes on that line, in words. The
 * picture only ever carries two things: the faces of whoever is voting for
 * them, and a muted microphone.
 */
export function Seat({
  seat,
  you,
  character,
  media,
  asleep,
  line,
  alarm,
  done,
  onPick,
  pickLabel,
  picked,
  dim,
  votes,
  voices,
  talking,
  shape = 'square',
}: {
  seat: SeatView
  you: boolean
  character?: Character
  media: Media
  /** Eyes closed: no cameras at night. */
  asleep: boolean
  line: ReactNode
  /** The line is about something bad: in red. */
  alarm?: boolean
  /** They've done what this part of the round asks of them. */
  done?: string | null
  /** Set when they can be chosen. */
  onPick?: () => void
  pickLabel?: string
  picked?: boolean
  dim?: boolean
  /** Who is naming them, by id. */
  votes?: string[]
  voices: (id: string) => { name: string; character?: Character }
  /** Just said something at the table. */
  talking?: boolean
  /** A small table has room for taller pictures. On a phone, `wide` keeps two rows of them on the screen. */
  shape?: 'square' | 'tall' | 'wide'
}) {
  const video = useRef<HTMLVideoElement>(null)
  const { stream, cameraOff, muted, onCall } = media
  const showVideo = !!stream && !cameraOff && onCall && seat.alive && !asleep
  const speaking = useSpeaking(seat.alive && onCall && !asleep ? stream : null, !muted) || talking

  useEffect(() => {
    if (video.current && video.current.srcObject !== stream) video.current.srcObject = stream
  }, [stream, showVideo])

  const Tag = onPick ? motion.button : motion.div
  return (
    <Tag
      type={onPick ? 'button' : undefined}
      onClick={onPick}
      whileHover={onPick ? { y: -8, rotate: -1.2 } : undefined}
      whileTap={onPick ? { scale: 0.96 } : undefined}
      animate={{ y: picked ? -8 : 0 }}
      transition={SPRING.card}
      aria-pressed={onPick ? !!picked : undefined}
      aria-label={onPick ? `${pickLabel} ${seat.name}` : undefined}
      className={cn(
        'relative flex min-w-0 flex-col rounded-[0.9rem] bg-bone p-1 text-left text-press shadow-[0_1rem_1.8rem_-0.8rem_#000] outline-none transition-[opacity,filter,box-shadow] duration-300 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-signal sm:rounded-[1.1rem] sm:p-1.5',
        dim && 'opacity-45',
        !seat.alive && 'opacity-55 grayscale',
        picked ? 'shadow-[0_0_0_4px_var(--color-hearts),0_1.5rem_2.4rem_-0.8rem_#000]' : speaking && 'shadow-[0_0_0_4px_var(--color-candle)]',
      )}
    >
      <span className={cn('relative block w-full overflow-hidden rounded-[0.65rem] bg-deep sm:rounded-[0.75rem]', shape === 'square' ? 'aspect-square' : shape === 'tall' ? 'aspect-square sm:aspect-[4/5]' : 'aspect-[6/5] sm:aspect-[4/5]')}>
        {/* Picture only: the call's sound plays from the always-on call audio. */}
        {showVideo ? <video ref={video} autoPlay playsInline muted className={cn('absolute inset-0 size-full object-cover', you && '-scale-x-100')} /> : <Portrait name={seat.name} character={character} className={cn('absolute inset-0', shape === 'wide' && 'max-sm:bottom-auto max-sm:aspect-square')} />}
        {onCall && muted && seat.alive && !asleep && seat.presence === 'online' && (
          <span className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-press/85 text-bone"><MicOff aria-label="Muted" className="size-3.5" /></span>
        )}
        {!!votes?.length && (
          <span className="absolute inset-x-1.5 bottom-1.5 flex items-center" aria-label={`Named by ${votes.map((id) => voices(id).name).join(', ')}`}>
            {votes.slice(0, 5).map((id, i) => (
              <motion.span key={id} title={voices(id).name} initial={{ scale: 0, y: -20 }} animate={{ scale: 1, y: 0 }} transition={SPRING.toss} className={cn('block overflow-hidden rounded-[0.55rem] ring-2 ring-hearts', i && '-ml-1.5 max-sm:-ml-3')}>
                <Portrait {...voices(id)} className="size-6 sm:size-8" />
              </motion.span>
            ))}
            {votes.length > 5 && <span className="ml-1 rounded-[0.4rem] bg-hearts px-1.5 text-[0.9rem] font-semibold text-bone">+{votes.length - 5}</span>}
          </span>
        )}
      </span>
      <span className="block w-full px-1 pb-1 pt-1.5 sm:px-1.5 sm:pt-2">
        <span className="flex items-center gap-1">
          <span className={cn('title title-s min-w-0 flex-1 truncate pb-0.5 max-sm:text-[1rem]', !seat.alive && 'line-through')}>{you ? 'You' : callName(seat.name)}</span>
          {done && seat.alive && <Check aria-label={done} strokeWidth={3.2} className="size-4 shrink-0 sm:size-4.5" />}
        </span>
        <span className={cn('block truncate text-[0.85rem] leading-tight sm:text-[0.95rem]', alarm || picked ? 'font-semibold text-hearts' : 'text-[#63554f]')}>{line || ' '}</span>
      </span>
    </Tag>
  )
}
