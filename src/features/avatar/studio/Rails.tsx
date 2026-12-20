import { memo, useDeferredValue } from 'react'

import { cn } from '@/lib/utils'
import { encodeAvatar } from '../codec'
import { FIELDS, type Avatar } from '../options'
import { FlatFace, usePortrait } from '../Portrait'
import type { Rail } from './shelves'

/** You, wearing this one. */
const Look = memo(function Look({ avatar, code, shot }: { avatar: Avatar; code: string; shot: 'face' | 'body' }) {
  const src = usePortrait(code, shot)
  return src ? <img src={src} alt="" draggable={false} className="size-full object-cover object-bottom" /> : <FlatFace avatar={avatar} body={shot === 'body'} className="size-full opacity-60" />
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
      <legend className="mb-3.5 flex w-full items-baseline justify-between gap-3">
        <span className="font-semibold">{rail.title}</span>
        <span className="text-mist">{options[value]}</span>
      </legend>
      <div className={cn(rail.kind === 'looks' ? 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-wrap gap-2.5')}>
        {options.map((name, i) => {
          const on = i === value
          const input = <input type="radio" name={rail.field} checked={on} onChange={() => onPick(rail.field, i)} onClick={() => on && rail.field === 'emote' && onPick(rail.field, i)} className="sr-only" aria-label={name} />
          if (rail.kind === 'colours') {
            return (
              <label key={name} title={name} className={cn('size-11 cursor-pointer rounded-full border-[1.5px] border-press transition-transform hover:scale-110 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-signal', on && 'shadow-[0_0_0_3px_var(--color-void),0_0_0_5.5px_var(--color-press)]')} style={{ background: rail.pots[i]!.hex }}>
                {input}
              </label>
            )
          }
          if (rail.kind === 'words') return <label key={name} className="choice">{input}{name}</label>
          const worn = { ...settled, [rail.field]: i, ...(rail.field !== 'pose' && rail.shot === 'body' ? { pose: 0 } : {}) }
          return (
            <label key={name} className="group cursor-pointer">
              {input}
              <span className={cn('block overflow-hidden rounded-[0.9rem] border-[1.5px] transition-colors group-has-[:focus-visible]:outline-3 group-has-[:focus-visible]:outline-offset-2 group-has-[:focus-visible]:outline-signal', rail.shot === 'body' ? 'aspect-[0.62]' : 'aspect-square', on ? 'border-press bg-gold' : 'border-line bg-deep group-hover:border-press')}>
                <Look avatar={worn} code={encodeAvatar(worn)} shot={rail.shot} />
              </span>
              <span className={cn('mt-1.5 block truncate text-center text-[0.9rem]', on ? 'font-semibold' : 'text-mist')}>{name}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
