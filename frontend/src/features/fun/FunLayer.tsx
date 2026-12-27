import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Crown, Star } from 'lucide-react'

import { emoteById, throwById, type ThrowDef } from '@/features/fun/catalog'
import { anchorFor, requestWave, type Anchor } from '@/features/fun/anchors'
import { ThrowArt } from '@/features/fun/ThrowArt'
import type { EmoteEvent, FunEvent, ThrowEvent, ToyEvent } from '@/features/fun/useFun'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'

/**
 * Everything fun that is happening in the room, drawn over the people doing it.
 *
 * Positions come from `anchorFor`, measured once when an effect starts: cards
 * stay where they are dealt, and an effect is over within three seconds, so
 * there is nothing to track. Nothing here takes pointer input — the layer sits
 * over the whole hub and must never swallow a click meant for the room.
 */

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const emojiFont: CSSProperties = {
  fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif',
  lineHeight: 1,
}

export function FunLayer({ events, youId }: { events: FunEvent[]; youId: string | null }) {
  const reduced = usePrefersReducedMotion()
  const toys = events.filter((e): e is ToyEvent => e.kind === 'toy')
  const bottle = toys.findLast((e): e is ToyEvent & { toy: 'bottle' } => e.toy === 'bottle')
  /* The last thing each person played, and only the last few of those. The bottle clears the table. */
  const results = toys.slice(bottle ? toys.indexOf(bottle) : 0).filter((e): e is Exclude<ToyEvent, { toy: 'bottle' }> => e.toy !== 'bottle').filter((e, i, all) => !all.slice(i + 1).some((later) => later.from.id === e.from.id)).slice(-3)

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {events.map((event) =>
          event.kind === 'emote' ? (
            <Emote key={event.id} event={event} reduced={reduced} />
          ) : event.kind === 'throw' ? (
            <Throw key={event.id} event={event} reduced={reduced} />
          ) : null,
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">{bottle && <Bottle key={bottle.id} event={bottle} reduced={reduced} youId={youId} />}</AnimatePresence>
      {/* Measured afresh each time there's something to show, since people come, go and step back. */}
      <Results key={results.length > 0 ? 'on' : 'off'} toys={results} reduced={reduced} youId={youId} />
    </div>
  )
}

// ── emotes ────────────────────────────────────────────────────────────────────

function useAnchor(id: string): Anchor {
  /* Measured once, at the moment the effect begins. */
  return useState(() => anchorFor(id) ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.3, h: 400 })[0]
}

function Emote({ event, reduced }: { event: EmoteEvent; reduced: boolean }) {
  const def = emoteById(event.emote)
  const at = useAnchor(event.from.id)

  useEffect(() => {
    requestWave(event.from.id)
  }, [event.emote, event.from.id])

  if (!def) return null
  const size = Math.max(40, Math.min(64, at.h * 0.12))
  const base: CSSProperties = { ...emojiFont, position: 'absolute', left: at.x, top: at.y, fontSize: size }

  if (reduced) {
    return (
      <motion.div
        style={{ ...base, x: '-50%', y: '-100%' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: 2.2, times: [0, 0.1, 0.8, 1] }}
      >
        {def.glyph}
      </motion.div>
    )
  }

  if (def.motion === 'fountain') {
    return (
      <>
        {Array.from({ length: 8 }, (_, i) => {
          const dx = rand(-70, 70)
          const rise = rand(110, 190)
          const scale = rand(0.55, 1)
          return (
            <motion.div
              key={i}
              style={{ ...base, x: '-50%', y: '-100%' }}
              initial={{ opacity: 0, scale: 0.2 }}
              animate={{
                opacity: [0, 1, 1, 0],
                scale: [0.2, scale * 1.15, scale],
                translateX: [0, dx * 0.4, dx],
                translateY: [0, -rise * 0.55, -rise],
                rotate: [0, rand(-25, 25)],
              }}
              transition={{ duration: rand(1.6, 2.2), delay: i * 0.07, ease: 'easeOut', times: [0, 0.18, 1] }}
            >
              {def.glyph}
            </motion.div>
          )
        })}
      </>
    )
  }

  const motionFor = {
    pop: { scale: [0.2, 1.35, 1, 1, 0.9], translateY: [12, -18, -30, -44, -60], rotate: [0, -6, 0, 0, 0] },
    wobble: { scale: [0.3, 1.2, 1, 1, 0.9], translateY: [10, -16, -30, -44, -58], rotate: [0, -18, 16, -14, 0] },
    bounce: { scale: [0.3, 1.2, 1, 1, 0.9], translateY: [10, -36, -16, -40, -58], rotate: [0, 0, 0, 0, 0] },
  }[def.motion]

  return (
    <motion.div
      style={{ ...base, x: '-50%', y: '-100%' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 1, 0], ...motionFor }}
      transition={{ duration: 2.3, times: [0, 0.14, 0.32, 0.8, 1], ease: 'easeOut' }}
    >
      {def.glyph}
    </motion.div>
  )
}

// ── throwing ──────────────────────────────────────────────────────────────────

function Throw({ event, reduced }: { event: ThrowEvent; reduced: boolean }) {
  const def = throwById(event.item)
  const from = useAnchor(event.from.id)
  const to = useAnchor(event.to.id)
  const [landed, setLanded] = useState(reduced)

  const path = useMemo(() => {
    if (!def) return null
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    /* High enough to read as a throw, never so high it sails through the top
       bar — on a laptop the heads are already near the top of the screen. */
    const ceiling = Math.max(30, Math.min(from.y, to.y) - 96)
    const loft = Math.min(ceiling, Math.max(70, distance * def.loft))
    const steps = 24
    const xs: number[] = []
    const ys: number[] = []
    const angles: number[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      xs.push(from.x + (to.x - from.x) * t)
      /* A parabola: steady across, up and back down. */
      ys.push(from.y + (to.y - from.y) * t - 4 * loft * t * (1 - t))
      const dx = to.x - from.x
      const dy = to.y - from.y - 4 * loft * (1 - 2 * t)
      angles.push((Math.atan2(dy, dx) * 180) / Math.PI)
    }
    return { xs, ys, angles }
  }, [def, from, to])

  useEffect(() => {
    if (reduced || !def) return
    const timer = setTimeout(() => setLanded(true), def.flight * 1000)
    return () => clearTimeout(timer)
  }, [def, reduced])

  /* The person who was hit flinches — their nameplate gives a little jolt. */
  useEffect(() => {
    if (!landed || reduced) return
    const plate = document.querySelector<HTMLElement>(`[data-hub-member="${CSS.escape(event.to.id)}"]`)
    plate?.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-7px) rotate(-2deg)' },
        { transform: 'translateX(6px) rotate(1.5deg)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 460, easing: 'ease-out' },
    )
  }, [landed, reduced, event.to.id])

  if (!def || !path) return null
  const aimed = def.spin === 0
  const size = Math.max(38, Math.min(56, to.h * 0.1))

  return (
    <>
      {!landed && (
        <motion.div
          style={{ position: 'absolute', left: 0, top: 0, x: '-50%', y: '-50%' }}
          initial={{ translateX: path.xs[0], translateY: path.ys[0], scale: 0.6 }}
          animate={{
            translateX: path.xs,
            translateY: path.ys,
            scale: [0.6, 1.1, 1, 1, 0.95],
            rotate: aimed ? path.angles.map((a) => a + (def.id === 'plane' ? 45 : -45)) : [0, def.spin * 360],
          }}
          transition={{ duration: def.flight, ease: 'linear' }}
        >
          <ThrowArt def={def} size={size} />
        </motion.div>
      )}
      {landed && <Impact def={def} at={to} reduced={reduced} />}
    </>
  )
}

const CONFETTI = ['#ff5a5a', '#ffd166', '#06d6a0', '#4cc9f0', '#b15efb', '#ff8fab']

function Impact({ def, at, reduced }: { def: ThrowDef; at: Anchor; reduced: boolean }) {
  const reaction = (
    <motion.div
      style={{ ...emojiFont, position: 'absolute', left: at.x, top: at.y - 8, fontSize: Math.max(40, at.h * 0.11), x: '-50%', y: '-100%' }}
      initial={{ opacity: 0, scale: 0.3 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.25, 1, 0.95], translateY: [8, -10, -18, -30] }}
      transition={{ duration: 1.9, delay: reduced ? 0 : 0.18, times: [0, 0.15, 0.75, 1] }}
    >
      {def.reaction}
    </motion.div>
  )
  if (reduced) return reaction

  const burst = (count: number, render: (i: number) => React.ReactNode) => Array.from({ length: count }, (_, i) => render(i))

  let particles: React.ReactNode = null
  switch (def.impact) {
    case 'confetti':
      particles = burst(34, (i) => {
        const angle = rand(0, Math.PI * 2)
        const speed = rand(60, 190)
        return (
          <motion.span
            key={i}
            className="absolute block"
            style={{ left: at.x, top: at.y, width: rand(6, 11), height: rand(10, 16), background: CONFETTI[i % CONFETTI.length], borderRadius: 2 }}
            initial={{ opacity: 1 }}
            animate={{
              translateX: [0, Math.cos(angle) * speed, Math.cos(angle) * speed * 1.2],
              translateY: [0, Math.sin(angle) * speed - 40, Math.sin(angle) * speed + 160],
              rotate: [0, rand(-540, 540)],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: rand(1.3, 2), ease: 'easeOut' }}
          />
        )
      })
      break
    case 'petals':
    case 'hearts':
      particles = burst(def.impact === 'hearts' ? 9 : 12, (i) => {
        const dx = rand(-90, 90)
        return (
          <motion.span
            key={i}
            className="absolute block"
            style={{ ...emojiFont, left: at.x, top: at.y, fontSize: rand(16, 26) }}
            animate={{
              translateX: [0, dx * 0.5, dx, dx * 0.8],
              translateY: [0, rand(-70, -30), rand(30, 80), rand(120, 190)],
              rotate: [0, rand(-160, 160)],
              opacity: [0, 1, 1, 0],
            }}
            transition={{ duration: rand(1.6, 2.3), ease: 'easeOut' }}
          >
            {def.impact === 'hearts' ? '💗' : '🌸'}
          </motion.span>
        )
      })
      break
    case 'feathers':
      particles = burst(12, (i) => {
        const dx = rand(-110, 110)
        return (
          <motion.span
            key={i}
            className="absolute block rounded-[50%] bg-white/90"
            style={{ left: at.x, top: at.y, width: rand(10, 16), height: rand(4, 7) }}
            animate={{
              translateX: [0, dx * 0.6, dx * 0.9, dx],
              translateY: [0, rand(-80, -40), rand(20, 60), rand(130, 200)],
              rotate: [0, rand(-90, 90), rand(-180, 180)],
              opacity: [0, 1, 1, 0],
            }}
            transition={{ duration: rand(2, 2.8), ease: 'easeOut' }}
          />
        )
      })
      break
    case 'splash':
      particles = (
        <>
          <motion.span
            className="absolute block rounded-full border-4 border-sky-300/80"
            style={{ left: at.x, top: at.y, width: 40, height: 40, x: '-50%', y: '-50%' }}
            animate={{ scale: [0.4, 3.6], opacity: [0.9, 0] }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
          {burst(16, (i) => {
            const angle = rand(Math.PI * 1.05, Math.PI * 1.95)
            const speed = rand(60, 150)
            return (
              <motion.span
                key={i}
                className="absolute block rounded-full bg-sky-300"
                style={{ left: at.x, top: at.y, width: rand(6, 11), height: rand(8, 14) }}
                animate={{
                  translateX: [0, Math.cos(angle) * speed],
                  translateY: [0, Math.sin(angle) * speed, Math.sin(angle) * speed + 180],
                  opacity: [1, 1, 0],
                }}
                transition={{ duration: rand(0.9, 1.3), ease: 'easeOut' }}
              />
            )
          })}
        </>
      )
      break
    case 'snow':
      particles = burst(14, (i) => {
        const angle = rand(0, Math.PI * 2)
        const r = rand(20, 70)
        return (
          <motion.span
            key={i}
            className="absolute block rounded-full bg-white"
            style={{ left: at.x, top: at.y, width: rand(10, 26), height: rand(10, 26), filter: 'blur(1px)' }}
            animate={{
              translateX: [0, Math.cos(angle) * r],
              translateY: [0, Math.sin(angle) * r, Math.sin(angle) * r + 50],
              scale: [0.3, 1.2, 0.6],
              opacity: [0.95, 0.85, 0],
            }}
            transition={{ duration: rand(0.9, 1.5), ease: 'easeOut' }}
          />
        )
      })
      break
    case 'splat':
      particles = (
        <motion.svg
          viewBox="0 0 100 100"
          width={110}
          height={110}
          className="absolute"
          style={{ left: at.x, top: at.y, x: '-50%', y: '-50%' }}
          animate={{ scale: [0.2, 1.15, 1, 1], opacity: [1, 1, 0.9, 0], translateY: [0, 0, 6, 26] }}
          transition={{ duration: 2.2, times: [0, 0.12, 0.6, 1] }}
        >
          <path
            d="M50 18c7 0 9 10 15 9s11-6 15 0-3 12 1 17 12 3 12 10-11 6-12 12 7 13 0 16-11-5-17-2-8 12-15 11-6-11-12-13-15 6-18-1 6-12 3-17-14-3-13-11 13-6 14-12-6-13 1-16 12 6 17 2 2-15 9-15z"
            fill="#e63946"
          />
          <circle cx="22" cy="80" r="5" fill="#e63946" />
          <circle cx="84" cy="22" r="4" fill="#e63946" />
          <circle cx="50" cy="50" r="10" fill="#ff7b84" opacity="0.7" />
        </motion.svg>
      )
      break
    case 'glide':
      particles = burst(6, (i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={{ ...emojiFont, left: at.x, top: at.y, fontSize: 16 }}
          animate={{ translateX: [0, rand(-50, 50)], translateY: [0, rand(-60, -10)], opacity: [0, 1, 0], scale: [0.4, 1.2, 0.6] }}
          transition={{ duration: 1, delay: i * 0.05 }}
        >
          ✨
        </motion.span>
      ))
      break
  }

  return (
    <>
      {particles}
      {reaction}
    </>
  )
}

// ── toys ──────────────────────────────────────────────────────────────────────

const PLATE = 'flex max-w-full items-center gap-4 rounded-[1.25rem] bg-deep py-3 pl-4 pr-6 text-left max-sm:gap-3 max-sm:py-2 max-sm:pl-3 max-sm:pr-4 text-chalk shadow-[0_1.4rem_2.8rem_-0.8rem_#000,0_0_0_1px_var(--color-line)]'

/** Everyone at the table, as one box: what's drawn between them has to know where they are, and not where the screen is. */
function useTable() {
  return useState(() => {
    const people = [...document.querySelectorAll<HTMLElement>('[data-hub-member]')].map((node) => node.getBoundingClientRect())
    const row = document.querySelector('[data-hub-row]')?.getBoundingClientRect()
    const left = row?.left ?? 16
    const width = row?.width ?? window.innerWidth - 32
    return {
      left,
      width,
      middle: people.length ? (Math.min(...people.map((box) => box.left)) + Math.max(...people.map((box) => box.right))) / 2 : left + width / 2,
      heads: people.length ? Math.min(...people.map((box) => box.top)) : window.innerHeight * 0.3,
      feet: people.length ? Math.max(...people.map((box) => box.bottom)) : window.innerHeight * 0.7,
      tall: people.length ? Math.max(...people.map((box) => box.height)) : 300,
    }
  })[0]
}

/**
 * What came of a toy, on a plate over the heads of the table.
 *
 * One for each person, so two of you rolling to see who goes first can both be
 * read. It comes out of whoever played it.
 */
function Results({ toys, reduced, youId }: { toys: Exclude<ToyEvent, { toy: 'bottle' }>[]; reduced: boolean; youId: string | null }) {
  const table = useTable()
  /* Down to the highest head. More than fits there comes down over them, and never off the top. */
  return (
    <div className="absolute top-3 flex flex-wrap content-end items-end justify-center gap-2" style={{ left: table.left, width: table.width, minHeight: Math.max(92, table.heads - 22) }}>
      <AnimatePresence mode="popLayout">
        {toys.map((event) => {
          const from = anchorFor(event.from.id)
          const who = event.from.id === youId ? 'You' : event.from.name
          return (
            <motion.div
              key={event.id}
              layout="position"
              className={PLATE}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4, x: from ? from.x - table.left - table.width / 2 : 0, y: from ? Math.max(40, from.y - table.heads + 60) : 40 }}
              animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              {event.toy === 'dice' && <Dice values={event.values} reduced={reduced} who={who} />}
              {event.toy === 'coin' && <Coin side={event.side} reduced={reduced} who={who} />}
              {event.toy === 'fortune' && <Fortune text={event.text} reduced={reduced} who={who} />}
              {event.toy === 'eightball' && <EightBall question={event.question} text={event.text} reduced={reduced} who={who} />}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

/** Who did it, then what came of it. */
function Caption({ line, result, done, long }: { line: string; result: string; done: boolean; /** A sentence and not a word. */ long?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="line-clamp-2 max-w-[22rem] text-mist">{line}</p>
      <motion.p className={cn('title text-chalk', long ? 'max-w-[22rem] text-[1.3rem] leading-tight [text-wrap:wrap]' : 'whitespace-nowrap text-[2rem] leading-none')} initial={false} animate={{ opacity: done ? 1 : 0, y: done ? 0 : 6 }}>
        {result}
      </motion.p>
    </div>
  )
}

/** Becomes true after `ms`, or at once with reduced motion. */
function useSettled(ms: number, reduced: boolean) {
  const [done, setDone] = useState(reduced)
  useEffect(() => {
    if (reduced) return
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms, reduced])
  return done
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
}
/** Where each number is on the cube, as the turn that puts it there. Turning the cube back by as much brings it to the front. */
const SIDES: Record<number, { x: number; y: number }> = { 1: { x: 0, y: 0 }, 2: { x: 90, y: 0 }, 3: { x: 0, y: 90 }, 4: { x: 0, y: -90 }, 5: { x: -90, y: 0 }, 6: { x: 0, y: 180 } }

/** A die that really tumbles, and stops on the number the server rolled. */
function Die({ value, place, reduced }: { value: number; place: number; reduced: boolean }) {
  const end = { rotateX: -SIDES[value]!.x, rotateY: -SIDES[value]!.y }
  return (
    <div className="size-13 shrink-0 [perspective:320px]">
      <motion.div className="size-full" initial={reduced ? false : { y: -46 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 190, damping: 9, delay: place * 0.12 }} style={{ transformStyle: 'preserve-3d' }}>
        <motion.div className="relative size-full" style={{ transformStyle: 'preserve-3d' }} initial={reduced ? false : { rotateX: end.rotateX - 540 - place * 180, rotateY: end.rotateY + 450 }} animate={end} transition={{ duration: 1 + place * 0.15, ease: [0.15, 0.7, 0.25, 1] }}>
          {Object.entries(SIDES).map(([side, turn]) => (
            <svg key={side} viewBox="0 0 100 100" className="absolute inset-0 size-full" style={{ transform: `rotateY(${turn.y}deg) rotateX(${turn.x}deg) translateZ(1.6rem)`, backfaceVisibility: 'hidden' }}>
              <rect width="100" height="100" rx="17" className="fill-hearts" />
              {PIPS[Number(side)]!.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="9" className="fill-bone" />)}
            </svg>
          ))}
        </motion.div>
      </motion.div>
    </div>
  )
}

function Dice({ values, reduced, who }: { values: number[]; reduced: boolean; who: string }) {
  const done = useSettled(1150, reduced)
  return (
    <>
      <div className="flex shrink-0 gap-3 px-1.5">{values.map((value, i) => <Die key={i} value={value} place={i} reduced={reduced} />)}</div>
      <Caption line={`${who} rolled`} done={done} result={String(values.reduce((a, b) => a + b, 0))} />
    </>
  )
}

function Coin({ side, reduced, who }: { side: 'heads' | 'tails'; reduced: boolean; who: string }) {
  const done = useSettled(1300, reduced)
  /* An even number of half-turns lands heads-up; odd lands tails. */
  const turns = side === 'heads' ? 8 : 9
  return (
    <>
      <div className="shrink-0 [perspective:500px]">
        <motion.div
          className="relative size-15"
          style={{ transformStyle: 'preserve-3d' }}
          initial={reduced ? false : { rotateX: 0, y: 0 }}
          animate={reduced ? { rotateX: side === 'heads' ? 0 : 180 } : { rotateX: turns * 180, y: [0, -46, 0] }}
          transition={{ duration: 1.3, ease: [0.2, 0.7, 0.3, 1] }}
        >
          {(['heads', 'tails'] as const).map((face) => (
            <div key={face} className="absolute inset-0 grid place-items-center rounded-full bg-candle text-press shadow-[inset_0_0_0_0.28rem_rgb(0_0_0/0.16)]" style={{ backfaceVisibility: 'hidden', transform: face === 'tails' ? 'rotateX(180deg)' : undefined }}>
              {face === 'heads' ? <Crown className="size-7 fill-current" /> : <Star className="size-7 fill-current" />}
            </div>
          ))}
        </motion.div>
      </div>
      <Caption line={`${who} flipped`} done={done} result={side === 'heads' ? 'Heads' : 'Tails'} />
    </>
  )
}

function Fortune({ text, reduced, who }: { text: string; reduced: boolean; who: string }) {
  const done = useSettled(750, reduced)
  return (
    <>
      <div className="relative h-12 w-16 shrink-0">
        {/* The cookie cracks in two around its slip of paper. */}
        <motion.span className="absolute left-1/2 top-4 block h-4 w-9 -translate-x-1/2 rounded-[2px] bg-bone" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.4 }} />
        {[-1, 1].map((dir) => (
          <motion.span
            key={dir}
            className={cn('absolute top-1 block h-10 w-8 bg-[#e2a24c] shadow-[inset_0_-0.4rem_0_#c4843a]', dir < 0 ? 'left-0 rounded-[90%_12%_20%_70%]' : 'right-0 rounded-[12%_90%_70%_20%]')}
            initial={reduced ? false : { x: 0, rotate: 0 }}
            animate={{ x: reduced ? dir * 7 : [0, dir * -2, dir * 7], rotate: reduced ? dir * 16 : [0, dir * -5, dir * 16] }}
            transition={{ duration: 0.7, times: reduced ? undefined : [0, 0.5, 1], ease: 'easeOut' }}
          />
        ))}
      </div>
      <Caption line={who === 'You' ? 'Your fortune' : `${who}’s fortune`} done={done} result={text} long />
    </>
  )
}

function EightBall({ question, text, reduced, who }: { question: string; text: string; reduced: boolean; who: string }) {
  const done = useSettled(1100, reduced)
  return (
    <>
      <motion.div
        className="grid size-15 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_34%_26%,#6a6163,#0a0808_60%)] shadow-[0_0_0_1px_var(--color-line)]"
        animate={reduced ? {} : { x: [0, -7, 7, -6, 6, -3, 3, 0], rotate: [0, -12, 12, -9, 9, -4, 4, 0] }}
        transition={{ duration: 1 }}
      >
        <span className="grid size-8 place-items-center rounded-full bg-bone"><motion.span className="title text-[1.3rem] leading-none text-press" initial={false} animate={{ scale: done ? [1, 1.25, 1] : 1 }}>8</motion.span></span>
      </motion.div>
      <Caption line={question ? `${who}: “${question}”` : `${who} asked the 8-ball`} done={done} result={text} long />
    </>
  )
}

/** How much shorter a thing lying on the board looks than one held up. */
const FLAT = 0.62

/** Spun on the board at everybody's feet, until it points at somebody. */
function Bottle({ event, reduced, youId }: { event: ToyEvent & { toy: 'bottle' }; reduced: boolean; youId: string | null }) {
  const table = useTable()
  const target = useAnchor(event.target.id)
  const done = useSettled(2600, reduced)
  const length = Math.max(130, Math.min(200, table.tall * 0.42))
  const at = { x: table.middle, y: table.feet - length * 0.28 }
  /* 0deg points straight up. The aim is at their middle, and measured on the board, which is seen at a slant. */
  const aim = (Math.atan2((target.y + target.h * 0.45 - at.y) / FLAT, target.x - at.x) * 180) / Math.PI + 90
  useEffect(() => {
    if (done) requestWave(event.target.id)
  }, [done, event.target.id])

  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <div className="absolute" style={{ left: at.x, top: at.y, transform: `translate(-50%, -50%) scaleY(${FLAT})` }}>
        <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(0_0_0/0.75),transparent)]" style={{ width: length * 1.5, height: length * 1.5 }} />
        <motion.svg viewBox="0 0 40 120" height={length} width={length / 3} className="relative block overflow-visible" initial={{ rotate: reduced ? aim : 0 }} animate={{ rotate: event.turns * 360 + aim }} transition={{ duration: reduced ? 0 : 2.6, ease: [0.12, 0.65, 0.2, 1] }}>
          <path d="M16 10h8v22c0 6 10 12 10 24v54a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V56c0-12 10-18 10-24z" className="fill-[#2c8a5b] stroke-bone" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="15" y="1" width="10" height="10" rx="2" className="fill-candle stroke-bone" strokeWidth="2.5" />
          <path d="M12 62c0-6 2-9 5-12" className="stroke-bone" strokeOpacity=".7" strokeWidth="3" fill="none" strokeLinecap="round" />
          <rect x="7.5" y="72" width="25" height="24" className="fill-bone" />
          <path d="M20 91c-6-4-8-7-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 3-2 6-8 10z" className="fill-hearts" />
        </motion.svg>
      </div>
      {/* Across their middle, where no result ever is and their face still shows. */}
      {done && (
        <motion.span
          className="title absolute block whitespace-nowrap rounded-[0.9rem] bg-hearts px-5 py-2 text-[1.7rem] leading-tight text-bone max-sm:rounded-[0.65rem] max-sm:px-3 max-sm:py-1 max-sm:text-[1.15rem] shadow-[0_1rem_2rem_-0.6rem_#000]"
          style={{ left: target.x, top: target.y + target.h * 0.5, x: '-50%', y: '-50%' }}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 16 }}
        >
          {event.target.id === youId ? 'You!' : `${event.target.name}!`}
        </motion.span>
      )}
    </motion.div>
  )
}
