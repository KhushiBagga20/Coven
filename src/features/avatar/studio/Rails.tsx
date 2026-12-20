import { memo, useDeferredValue } from 'react'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'
import { encodeAvatar } from '../codec'
import { FIELDS, type Avatar } from '../options'
import { FlatFace, usePortrait } from '../Portrait'
import type { Rail } from './shelves'

/** You, wearing this one. */
const Look = memo(function Look({ avatar, code, shot }: { avatar: Avatar; code: string; shot: 'face' | 'body' }) {
  const src = usePortrait(code, shot)
  return src ? <img src={src} alt="" draggable={false} className={cn('size-full object-cover', shot === 'body' && 'scale-[1.04]')} /> : <FlatFace avatar={avatar} body={shot === 'body'} className="size-full p-1 opacity-70" />
})

/**
 * One list of things to choose from. Native radio buttons underneath, so arrow
 * keys move along it and a screen reader says how many there are.
 */
export function RailView({ rail, avatar, onPick }: { rail: Rail; avatar: Avatar; onPick: (field: Rail['field'], value: number) => void }) {
  /* The pictures may lag a click behind; the figure in the mirror never does. */
  const settled = useDeferredValue(avatar)
  if (rail.kind === 'colours' && rail.needs && avatar[rail.needs] === 0) return null
  const options = FIELDS[rail.field]
  const value = avatar[rail.field]

  return (
    <fieldset>
      <legend className="mb-3 flex w-full items-baseline justify-between gap-3">
        <span className="text-[1.05rem] font-semibold">{rail.title}</span>
        <span className="text-[0.92rem] text-ink-soft">{options[value]}</span>
      </legend>
      <div className={cn(rail.kind === 'looks' ? 'grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-wrap gap-2.5')}>
        {options.map((name, i) => {
          const on = i === value
          const input = <input type="radio" name={rail.field} checked={on} onChange={() => onPick(rail.field, i)} onClick={() => on && rail.field === 'emote' && onPick(rail.field, i)} className="sr-only" aria-label={name} />
          const ring = 'has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink'

          if (rail.kind === 'colours') {
            const pot = rail.pots[i]!
            return (
              <label key={name} title={name} className={cn('grid size-12 cursor-pointer place-items-center rounded-[38%] transition-transform hover:-translate-y-0.5', ring, on && 'shadow-[0_0_0_3px_var(--color-paper),0_0_0_6px_var(--color-ink)]')} style={{ background: pot.hex }}>
                {input}
                {on && <Check aria-hidden className="size-5 stroke-[3.5] text-white mix-blend-difference" />}
              </label>
            )
          }
          if (rail.kind === 'words') {
            return (
              <label key={name} className={cn('piece flex min-h-12 cursor-pointer items-center rounded-[1.1rem] px-5 font-semibold', on ? 'piece-ink' : 'piece-cream', ring)}>
                {input}
                {name}
              </label>
            )
          }
          const worn = { ...settled, [rail.field]: i, ...(rail.field !== 'pose' && rail.shot === 'body' ? { pose: 0 } : {}) }
          return (
            <label key={name} className={cn('group cursor-pointer overflow-hidden rounded-[1.4rem] transition-transform hover:-translate-y-0.5', ring, on ? 'bg-butter shadow-[0_0.3rem_0_0_var(--color-ink)]' : 'bg-lilac')}>
              {input}
              <span className={cn('block overflow-hidden', rail.shot === 'body' ? 'aspect-[0.82]' : 'aspect-square')}><Look avatar={worn} code={encodeAvatar(worn)} shot={rail.shot} /></span>
              <span className={cn('block truncate px-2 py-1.5 text-center text-[0.8rem] font-medium', on && 'bg-ink text-chalk')}>{name}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
