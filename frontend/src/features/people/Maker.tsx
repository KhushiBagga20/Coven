import { memo, useState, type CSSProperties, type ReactNode } from 'react'

import { CLOTH, CLOTH_NAMES } from '@/features/deck/inks'
import { cn } from '@/lib/utils'
import { drawHead, drawHeadEdge, useArt } from './drawing'
import { Figure } from './Figure'
import { BEARDS, DYES, FACES, GLASSES, HAIR, POSES, SKINS, type Look, type LookField } from './look'

/** What part of a head to look at: all of it, or close up on the face. */
const CROPS = { head: '-165 -135 770 850', face: '95 130 380 400' } as const

/** One choice, as you'd look with it. */
const HeadTile = memo(function HeadTile({ look, crop }: { look: Look; crop: keyof typeof CROPS }) {
  const art = useArt()
  return <svg viewBox={CROPS[crop]} aria-hidden className="size-full" dangerouslySetInnerHTML={{ __html: art ? drawHeadEdge(look, art) + drawHead(look, art) : '' }} />
}, (a, b) => a.crop === b.crop && (['hair', 'dye', 'face', 'beard', 'glasses', 'skin'] as const).every((field) => a.look[field] === b.look[field]))

const TABS = ['Hair', 'Face', 'Clothes'] as const

/**
 * Making a person. Every choice is drawn on you, so you're picking between
 * yourselves and not between words.
 */
export function Maker({ look, onChange, className }: { look: Look; onChange: (look: Look) => void; className?: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Hair')

  const row = (field: LookField, label: string, names: readonly string[], draw: (i: number) => ReactNode, size: string) => (
    <div className="border-t border-line py-4 first:border-t-0">
      <p className="mb-2.5 flex items-baseline justify-between gap-4"><span className="font-semibold">{label}</span><span className="text-mist">{names[look[field]]}</span></p>
      <div role="radiogroup" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${size}, 1fr))` }}>
        {names.map((name, i) => (
          <button key={name} type="button" role="radio" aria-checked={look[field] === i} aria-label={name} title={name} onClick={() => onChange({ ...look, [field]: i })} className="tile overflow-hidden">{draw(i)}</button>
        ))}
      </div>
    </div>
  )
  const swatch = (colour: string) => <span className="my-2.5 size-8 rounded-full ring-1 ring-dusk/50" style={{ background: colour }} />
  const head = (field: LookField, crop: keyof typeof CROPS) => (i: number) => <span className={cn('block w-full', crop === 'head' ? 'aspect-[10/11] p-1' : 'aspect-square p-1.5')}><HeadTile look={{ ...look, [field]: i }} crop={crop} /></span>

  return (
    <div className={className}>
      <div role="tablist" aria-label="What to change" className="flex gap-2">
        {TABS.map((name) => <button key={name} type="button" role="tab" id={`make-${name}`} aria-controls="make-panel" aria-selected={tab === name} aria-pressed={tab === name} onClick={() => setTab(name)} className="choice min-h-11 flex-1 justify-center px-5 text-[1.05rem] sm:flex-none">{name}</button>)}
      </div>
      <div role="tabpanel" id="make-panel" aria-labelledby={`make-${tab}`} className="mt-2">
        {tab === 'Hair' && <>
          {row('dye', 'Colour', DYES.map(([name]) => name), (i) => swatch(DYES[i]![1]), '3.2rem')}
          {row('hair', 'Style', HAIR, head('hair', 'head'), '4.6rem')}
        </>}
        {tab === 'Face' && <>
          {row('skin', 'Skin', SKINS.map(([name]) => name), (i) => swatch(SKINS[i]![1]), '3.2rem')}
          {row('face', 'Expression', FACES, head('face', 'face'), '4.6rem')}
          {row('glasses', 'Glasses', GLASSES, head('glasses', 'face'), '4.6rem')}
          {row('beard', 'Beard', BEARDS, head('beard', 'face'), '4.6rem')}
        </>}
        {tab === 'Clothes' && <>
          {row('top', 'Top', CLOTH_NAMES, (i) => swatch(CLOTH[i]!), '3.2rem')}
          {row('legs', 'Trousers', CLOTH_NAMES, (i) => swatch(CLOTH[i]!), '3.2rem')}
          {row('back', 'Behind your face', CLOTH_NAMES, (i) => swatch(CLOTH[i]!), '3.2rem')}
          {row('pose', 'Outfit and pose', POSES, (i) => <span className="flex h-36 items-end justify-center p-2" style={{ '--tall': '8rem' } as CSSProperties}><Figure look={{ ...look, pose: i }} mood="still" /></span>, '6rem')}
        </>}
      </div>
    </div>
  )
}
