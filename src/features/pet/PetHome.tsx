import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Dialog } from 'radix-ui'
import { ArrowLeft, Dices, Pencil } from 'lucide-react'

import { LivePet } from '@/features/pet/LivePet'
import { PETS, petOf, STAGE } from '@/features/pet/looks'
import { PetArt } from '@/features/pet/PetArt'
import { feelingFor } from '@/features/pet/PetFeelings'
import { CareArt, Egg, FOOD_NAME, FoodArt, Glyph, type CareName } from '@/features/pet/things'
import type { useMimic } from '@/features/pet/useMimic'
import type { usePet } from '@/features/pet/usePet'
import type { Food, Pet, PetEvent, Species } from '@/features/pet/types'
import { Board, ripple } from '@/features/play/Board'
import { Poster } from '@/features/play/Poster'
import { ActionBar, Say } from '@/features/play/Say'
import { calm, SPRING } from '@/lib/motion'
import { cn, type CSSVars } from '@/lib/utils'

type Pets = ReturnType<typeof usePet>
type Mimic = ReturnType<typeof useMimic>
type HomeProps = { pets: Pets; selfId: string | undefined; mimic: Mimic; level: number; speaker: string | null }

/**
 * The pet's own page: choosing one, watching it hatch, and looking after it.
 * Everyone in the room shares it, and sees it react wherever they are.
 */
export function PetHome({ onClose, ...home }: HomeProps & { onClose: () => void }) {
  const { pet, adoptedBy } = home.pets
  /* Here to see it hatch, whoever pressed the button. */
  const [hatching, setHatching] = useState(!pet)
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          data-lenis-prevent
          onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus() }}
          onEscapeKeyDown={(event) => { if (document.activeElement instanceof HTMLInputElement && document.activeElement.name === 'rename') event.preventDefault() }}
          className="arrive fixed inset-0 z-[160] flex flex-col bg-void text-chalk outline-none"
        >
          <Board className="absolute" />
          <Dialog.Title className="sr-only">{pet ? pet.name : 'Adopt a pet'}</Dialog.Title>
          <div className="sheet relative z-10 flex shrink-0 items-center gap-2 py-3">
            <Dialog.Close className="btn btn-quiet -ml-3 px-3"><ArrowLeft aria-hidden className="size-5" /> Back</Dialog.Close>
          </div>
          {!pet ? <Adopt pets={home.pets} />
            : hatching ? <Hatch pet={pet} by={adoptedBy && adoptedBy.id !== home.selfId ? adoptedBy.name : null} onDone={() => { setHatching(false); void home.pets.act('pet') }} />
              : <Care {...home} pet={pet} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ── choosing one ─────────────────────────────────────────────────────── */

function Adopt({ pets }: { pets: Pets }) {
  const [species, setSpecies] = useState<Species>('cat')
  /* Until you type one, the name goes with the animal. */
  const [typed, setTyped] = useState<string | null>(null)
  const [turn, setTurn] = useState(0)
  const [busy, setBusy] = useState(false)
  const choice = petOf(species)
  const idea = choice.names[turn % choice.names.length]!
  const name = (typed ?? idea).trim() || idea

  const submit = async () => {
    if (busy) return
    setBusy(true)
    await pets.adopt(species, name)
    setBusy(false)
  }

  return (
    <form className="relative flex min-h-0 flex-1 flex-col" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="sheet @container flex min-h-full flex-col items-center justify-center gap-7 pb-8 pt-2 text-center sm:gap-10">
          <header className="w-full">
            <Poster as="h2" text="Who’s coming home?" most={6.5} />
            <p className="mx-auto mt-4 max-w-[46ch] text-pretty text-[1.08rem] text-mist">Your space keeps one pet, and everyone looks after it. Feed it, play with it, and it grows up.</p>
          </header>
          <div role="radiogroup" aria-label="Which pet" className="grid w-full max-w-[22rem] grid-cols-2 gap-3.5 sm:max-w-[56rem] sm:grid-cols-4 sm:gap-6">
            {PETS.map((pet, i) => {
              const on = pet.id === species
              return (
                <label key={pet.id} className="arrive cursor-pointer" style={{ '--i': i } as CSSVars}>
                  <input type="radio" name="species" className="peer sr-only" checked={on} onChange={(event) => { setSpecies(pet.id); const box = event.currentTarget.parentElement!.getBoundingClientRect(); ripple(box.left + box.width / 2, box.top + box.height / 2, 3) }} />
                  <motion.span
                    animate={{ y: on ? -10 : 0, rotate: on ? -1.6 : 0 }}
                    whileHover={{ y: on ? -10 : -5 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING.card}
                    className={cn('flex aspect-[7/8] flex-col rounded-[1.1rem] p-1.5 shadow-[0_1rem_1.8rem_-0.8rem_#000] transition-[filter] duration-200 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-signal sm:aspect-[5/7] sm:p-2', !on && 'brightness-[0.8] hover:brightness-100')}
                    style={{ backgroundColor: pet.stock, color: pet.ink, ...(pet.id === 'panda' && { boxShadow: 'inset 0 0 0 1.5px #5c5452, 0 1rem 1.8rem -0.8rem #000' }) }}
                  >
                    <span className="flex min-h-0 flex-1 items-end justify-center overflow-hidden rounded-[0.75rem]" style={{ backgroundColor: pet.field }}>
                      <PetArt species={pet.id} expression={on ? 'happy' : 'idle'} className="h-[94%] w-full" />
                    </span>
                    <span className="title title-s py-2.5 sm:title-m sm:py-3.5">{pet.label}</span>
                  </motion.span>
                </label>
              )
            })}
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-line bg-void pb-[calc(0.9rem+env(safe-area-inset-bottom))] pt-3.5">
        <div className="sheet flex max-w-[44rem] flex-wrap items-center gap-2.5 sm:flex-nowrap sm:gap-3.5">
          <label htmlFor="pet-name" className="shrink-0 font-semibold max-sm:sr-only">Call it</label>
          <span className="relative min-w-0 flex-1 max-sm:basis-full">
            <input id="pet-name" autoComplete="off" value={typed ?? idea} maxLength={20} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setTyped(event.target.value)} placeholder={idea} className="field min-h-14 pr-14 text-[1.15rem] font-semibold" />
            <button type="button" onClick={() => { setTyped(null); setTurn((n) => n + 1) }} aria-label="Suggest another name" title="Suggest another name" className="btn btn-icon btn-quiet absolute right-1.5 top-1.5"><Dices aria-hidden className="size-5" /></button>
          </span>
          <button type="submit" disabled={busy} className="btn btn-main btn-big max-w-full max-sm:w-full"><span className="truncate">Adopt {name}</span></button>
        </div>
        {pets.error && <p role="alert" className="sheet mt-2 max-w-[44rem] text-signal-bright">{pets.error}</p>}
      </div>
    </form>
  )
}

/* ── hatching ─────────────────────────────────────────────────────────── */

function Hatch({ pet, by, onDone }: { pet: Pet; by: string | null; onDone: () => void }) {
  const [step, setStep] = useState<'egg' | 'crack' | 'out'>(() => (calm() ? 'out' : 'egg'))
  const nest = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (step === 'out') {
      const box = nest.current?.getBoundingClientRect()
      if (box) ripple(box.left + box.width / 2, box.top + box.height / 2, 9)
      button.current?.focus()
      return
    }
    const timer = window.setTimeout(() => setStep(step === 'egg' ? 'crack' : 'out'), step === 'egg' ? 1300 : 800)
    return () => window.clearTimeout(timer)
  }, [step])
  const out = step === 'out'
  return (
    <div className="sheet @container relative flex min-h-0 flex-1 flex-col items-center justify-center gap-6 pb-16 text-center">
      <div ref={nest} className="relative h-[min(24rem,46svh)] w-80">
        {out ? (
          <>
            <motion.div className="absolute inset-0" style={{ originY: 1 }} initial={{ scale: 0.2, y: 40 }} animate={{ scale: 1, y: 0 }} transition={SPRING.toss}><PetArt species={pet.species} expression="happy" className="size-full" /></motion.div>
            {!calm() && (
              <>
                <motion.div className="absolute inset-x-0 top-[14%] mx-auto w-52" initial={{ y: 0, rotate: 0, opacity: 1 }} animate={{ y: -210, x: 120, rotate: 75, opacity: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }}><Egg half="top" className="w-full" /></motion.div>
                <motion.div className="absolute inset-x-0 top-[14%] mx-auto w-52" initial={{ y: 0, opacity: 1 }} animate={{ y: 90, x: -110, rotate: -50, opacity: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }}><Egg half="bottom" className="w-full" /></motion.div>
              </>
            )}
          </>
        ) : (
          <motion.div
            className="absolute inset-x-0 top-[14%] mx-auto w-52"
            style={{ originY: 1 }}
            animate={step === 'egg' ? { rotate: [0, -7, 6, -4, 0, 0, 8, -8, 5, 0] } : { rotate: [-9, 9, -9], scale: [1, 1.05] }}
            transition={step === 'egg' ? { duration: 1.3 } : { rotate: { duration: 0.16, repeat: Infinity }, scale: { duration: 0.8 } }}
          >
            <Egg cracked={step === 'crack'} className="w-full" />
          </motion.div>
        )}
      </div>
      <div className="flex min-h-48 w-full flex-col items-center" aria-live="polite">
        {out && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING.page, delay: 0.15 }} className="flex w-full flex-col items-center">
            <Poster as="h2" text={`Meet ${pet.name}`} most={6.5} />
            <p className="mt-4 text-[1.08rem] text-mist">{by ? `${by} adopted a ${petOf(pet.species).label.toLowerCase()} for everyone.` : `Your space has a ${petOf(pet.species).label.toLowerCase()} now.`}</p>
            <button ref={button} type="button" onClick={onDone} className="btn btn-main btn-big mt-6">Say hello</button>
          </motion.div>
        )}
      </div>
    </div>
  )
}

/* ── looking after it ─────────────────────────────────────────────────── */

const CARE: { id: CareName; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'play', label: 'Play' },
  { id: 'tickle', label: 'Tickle' },
  { id: 'talk', label: 'Talk' },
  { id: 'poke', label: 'Poke' },
]
const FOODS = Object.keys(FOOD_NAME) as Food[]

function Care({ pets, pet, selfId, mimic, level, speaker }: HomeProps & { pet: Pet }) {
  const [feeding, setFeeding] = useState(false)
  const talking = mimic.mode !== 'off' && mimic.mode !== 'denied'
  const feeling = feelingFor(pet, selfId)
  const gone = pet.pose === 'away'

  /* What it wants most is the one red card. */
  const wants: CareName | null = feeling || talking ? null : pet.mood === 'hungry' ? 'feed' : pet.mood === 'sad' ? 'play' : null
  const say = talking ? { title: `${pet.name} is listening`, line: mimic.mode === 'hearing' ? 'Keep going…' : 'Say something, and hear it said right back.' }
    : feeling ?? (
      pet.mood === 'hungry' ? { title: `${pet.name} is hungry`, line: 'Something to eat would help.' }
        : pet.mood === 'sad' ? { title: `${pet.name} is lonely`, line: 'Play a game, or just say hello.' }
          : { title: pet.mood === 'happy' ? `${pet.name} is happy` : `${pet.name} is doing fine`, line: `Tap or rub ${pet.name} to say hello.` })
  const action = talking ? <button type="button" onClick={mimic.stop} className="btn btn-main btn-big">Stop listening</button>
    : feeling?.sorry ? <button type="button" onClick={() => void pets.act('sorry')} className="btn btn-main btn-big">Say sorry</button> : null
  const problem = pets.error ?? (mimic.mode === 'denied' ? `${pet.name} can’t hear you: the microphone is blocked. Allow it for this site in your browser’s settings.` : null)
  const status = feeling?.progress && <Hearts {...feeling.progress} />

  const press = (id: CareName) => {
    if (id === 'feed') setFeeding(true)
    else if (id === 'talk') void (talking ? mimic.stop() : mimic.start())
    else void pets.act(id)
  }

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="sheet grid min-h-full gap-x-8 gap-y-5 pb-6 pt-1 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="flex min-w-0 flex-col gap-5">
            <Say title={say.title} line={say.line} action={action} status={status} />
            <div className="relative h-[19rem] shrink-0 sm:h-[24rem] lg:h-auto lg:min-h-[17rem] lg:flex-1 lg:shrink">
              <Room wall={petOf(pet.species).wall} />
              <LivePet
                pet={pet}
                event={pets.event}
                selfId={selfId}
                mimic={mimic.mode}
                level={level}
                speaker={speaker}
                className="absolute inset-x-0 bottom-[5%] mx-auto aspect-[4/5] h-[84%] max-h-[25rem]"
                onStroke={() => void pets.act('pet')}
              />
            </div>
            <div className="min-h-[8.2rem] shrink-0" role="group" aria-label={feeding ? 'What to feed it' : 'What to do'}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={feeding ? 'food' : 'care'} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={SPRING.page}>
                  <div className={cn('grid gap-2 sm:gap-3', feeding ? 'grid-cols-6' : 'grid-cols-5')}>
                    {feeding
                      ? FOODS.map((food) => <Thing key={food} label={FOOD_NAME[food]} hideLabel disabled={gone} onClick={() => void pets.act('feed', food)}><FoodArt food={food} className="w-full max-w-14" /></Thing>)
                      : CARE.map(({ id, label }) => <Thing key={id} label={label} red={id === wants} on={id === 'talk' && talking} disabled={gone} onClick={() => press(id)}><CareArt name={id} className="w-full max-w-14" /></Thing>)}
                  </div>
                  {feeding && (
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <p className="text-mist">Everyone has a favourite. Find {pet.name}’s.</p>
                      <button type="button" onClick={() => setFeeding(false)} className="btn btn-small">Done</button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            {problem && <p role="alert" className="-mt-2 text-signal-bright">{problem}</p>}
          </div>
          <Facts pets={pets} pet={pet} selfId={selfId} />
        </div>
      </div>
      <ActionBar action={action} status={status} />
    </>
  )
}

function Hearts({ have, need }: { have: number; need: number }) {
  return <span role="img" aria-label={`${have} of ${need} hearts`} className="flex gap-1.5">{Array.from({ length: need }, (_, i) => <Glyph key={i} name="heart" className={cn('size-6 transition-opacity', i >= have && 'opacity-25 grayscale')} />)}</span>
}

/** Something to do, or to eat: a card, like everything else you choose. */
function Thing({ label, hideLabel, red, on, disabled, onClick, children }: { label: string; hideLabel?: boolean; red?: boolean; on?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={on}
      aria-label={hideLabel ? label : undefined}
      title={hideLabel ? label : undefined}
      whileHover={{ y: -6, rotate: -1.4 }}
      whileTap={{ scale: 0.93, y: 0 }}
      transition={SPRING.key}
      className={cn('flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-[0.9rem] px-2 py-3 shadow-[0_1rem_1.8rem_-0.8rem_#000] outline-offset-4 disabled:opacity-35 sm:gap-2 sm:px-3 sm:py-3.5', red ? 'bg-hearts text-bone' : 'bg-bone text-press', on && 'outline-3 outline-signal')}
    >
      {red ? <span className="grid w-full max-w-16 place-items-center rounded-[0.6rem] bg-bone p-1">{children}</span> : children}
      {!hideLabel && <span className="title title-s max-sm:text-[1rem]">{label}</span>}
    </motion.button>
  )
}

/** Where it lives: a chequered floor, a window with the moon in it, and a cushion. */
function Room({ wall }: { wall: string }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[1.3rem] border-[0.4rem] border-bone bg-press shadow-[0_1.4rem_2.4rem_-0.8rem_#000]">
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" className="size-full">
        <rect width="800" height="420" fill={wall} />
        <path d="M400 0h400v300H400Z" fill="#0c0a0a" opacity="0.13" />
        <g transform="translate(585 40)">
          <path d="M0 170V60a60 60 0 0 1 120 0v110Z" fill="#f5eee1" />
          <path d="M10 160V60a50 50 0 0 1 100 0v100Z" fill="#0c0a0a" />
          <circle cx="74" cy="58" r="20" fill="#f4b740" /><circle cx="66" cy="53" r="17" fill="#0c0a0a" />
          <path d="M57 10h6v150h-6ZM10 92h100v6H10Z" fill="#f5eee1" />
          <path d="M-8 168h136v12H-8Z" fill="#d9c9b4" />
        </g>
        <g transform="translate(108 62)">
          <rect width="92" height="116" rx="8" fill="#f5eee1" /><rect x="8" y="8" width="76" height="100" rx="4" fill="#1b1616" />
          <path d="M46 78C26 61 20 54 20 44c0-8 6-14 13-14 5 0 10 3 13 8 3-5 8-8 13-8 7 0 13 6 13 14 0 10-6 17-26 34Z" fill="#d61a2c" />
        </g>
        <path d="M0 292h800v128H0Z" fill="#f5eee1" />
        {FLOOR.map((d) => <path key={d} d={d} fill="#1b1616" />)}
        <path d="M0 286h800v10H0Z" fill="#0c0a0a" />
        <ellipse cx="400" cy="384" rx="170" ry="27" fill="#6d0f1a" /><ellipse cx="400" cy="377" rx="170" ry="27" fill="#d61a2c" /><ellipse cx="400" cy="377" rx="146" ry="20" fill="none" stroke="#f5eee1" strokeWidth="3" strokeDasharray="10 9" />
      </svg>
    </div>
  )
}
/* Every other tile, narrowing towards the back wall. */
const FLOOR = (() => {
  const rows = [292, 312, 342, 382, 436]
  const at = (i: number, y: number) => 400 + i * 58 * (1 + (y - 292) / 105)
  return rows.slice(0, -1).flatMap((y, r) => Array.from({ length: 16 }, (_, i) => i - 8).filter((i) => (i + r) % 2 === 0).map((i) => `M${at(i, y).toFixed(1)} ${y}L${at(i + 1, y).toFixed(1)} ${y}L${at(i + 1, rows[r + 1]!).toFixed(1)} ${rows[r + 1]}L${at(i, rows[r + 1]!).toFixed(1)} ${rows[r + 1]}Z`))
})()

/* ── who it is, and how it's doing ────────────────────────────────────── */

const foodWord = (hunger: number) => (hunger < 20 ? 'Full' : hunger < 50 ? 'Fine' : hunger < 80 ? 'Peckish' : 'Hungry')
const moodWord = (happiness: number) => (happiness >= 70 ? 'Happy' : happiness >= 30 ? 'All right' : 'Lonely')

function Facts({ pets, pet, selfId }: { pets: Pets; pet: Pet; selfId: string | undefined }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [log, setLog] = useState<PetEvent[]>([])
  useEffect(() => {
    const e = pets.event
    if (e && e.action !== 'talk') setLog((l) => (l.some((x) => x.id === e.id) ? l : [e, ...l].slice(0, 5)))
  }, [pets.event])
  const days = Math.max(1, Math.ceil((Date.now() - pet.bornAt) / 86_400_000))
  const stage = STAGE[pet.stage]
  const rename = () => {
    if (draft?.trim() && draft.trim() !== pet.name) void pets.rename(draft.trim())
    setDraft(null)
  }
  return (
    <aside className="panel flex flex-col gap-6 self-stretch p-5 sm:p-6">
      <div>
        {draft === null ? (
          <div className="flex items-center justify-between gap-2">
            <h3 className="title title-m min-w-0 truncate pb-1">{pet.name}</h3>
            <button type="button" onClick={() => setDraft(pet.name)} aria-label={`Rename ${pet.name}`} title="Rename" className="btn btn-icon btn-quiet -mr-2"><Pencil aria-hidden className="size-4.5" /></button>
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); rename() }}>
            <input autoFocus name="rename" aria-label="New name" autoComplete="off" value={draft} maxLength={20} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Escape' && setDraft(null)} className="field min-w-0 flex-1 font-semibold" />
            <button type="submit" className="btn btn-ink">Save</button>
          </form>
        )}
        <p className="mt-0.5 text-mist">{stage.now}, {days === 1 ? 'born today' : `${days} days old`}</p>
      </div>
      <div className="flex flex-col gap-4">
        <Meter label="Food" value={100 - pet.hunger} word={foodWord(pet.hunger)} low={pet.hunger >= 80} />
        <Meter label="Mood" value={pet.happiness} word={moodWord(pet.happiness)} low={pet.happiness < 30} />
        <Meter label="Growing" value={pet.progress * 100} word={stage.next ? `${Math.round(pet.progress * 100)}% to ${stage.next}` : 'Done'} />
      </div>
      <div className="border-t border-line pt-5">
        <h4 className="title title-s">Just now</h4>
        <ul className="mt-2.5 space-y-1.5 text-mist">
          {log.map((e) => <motion.li key={e.id} layout="position" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={SPRING.page}><span className="font-semibold text-chalk">{e.by.id === selfId ? 'You' : e.by.name}</span> {describe(e, pet.name)}</motion.li>)}
          {log.length === 0 && <li>Nothing yet.</li>}
        </ul>
      </div>
    </aside>
  )
}

function Meter({ label, value, word, low }: { label: string; value: number; word: string; low?: boolean }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div>
      <div className="flex justify-between gap-3"><span className="font-semibold">{label}</span><span className={low ? 'font-semibold text-signal-bright' : 'text-mist'}>{word}</span></div>
      <div role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={word} className="mt-2 h-2.5 overflow-hidden rounded-full bg-elevated">
        <motion.div className={cn('h-full rounded-full', low ? 'bg-hearts' : 'bg-bone')} initial={false} animate={{ width: `${v}%` }} transition={SPRING.page} />
      </div>
    </div>
  )
}

function describe(e: PetEvent, name: string) {
  if (e.reaction === 'away') return `looked for ${name}`
  if (e.reaction === 'turnaway') return `tried to be nice, but ${name} wants a sorry first`
  if (e.reaction === 'forgive') return `made up with ${name}`
  switch (e.action) {
    case 'feed': {
      const food = e.food ? FOOD_NAME[e.food].toLowerCase() : 'something'
      return e.reaction === 'full' ? `offered ${food}, but ${name} was full` : `fed ${name} ${food}${e.reaction === 'love' ? ', a favourite!' : ''}`
    }
    case 'pet': return `stroked ${name}`
    case 'poke': return e.reaction === 'leave' ? `poked ${name} once too often, and it left` : e.reaction === 'sulk' ? `poked ${name}, and it’s sulking` : `poked ${name}`
    case 'sorry': return `said sorry to ${name}`
    case 'tickle': return `tickled ${name}`
    case 'play': return e.reaction === 'sulk' ? `wanted to play, but ${name} is too hungry` : `played with ${name}`
    default: return `talked to ${name}`
  }
}
