import { useEffect, useState } from 'react'

import { canRender3D } from '@/lib/webgl'
import { cn } from '@/lib/utils'
import { decodeAvatar, encodeAvatar, hashOf, mix, paletteOf } from './codec'
import type { Avatar } from './options'
import type { Shot } from './booth'

const GROUNDS = ['var(--color-butter)', 'var(--color-mint)', 'var(--color-lavender)', 'var(--color-powder)', 'var(--color-pistachio)', 'var(--color-peri)']

const taken = new Map<string, string>()

/** The picture of a character, once the booth has taken it. Loads three.js only then. */
export function usePortrait(code: string | null, shot: Shot = 'face') {
  const key = `${shot}:${code}`
  const [src, setSrc] = useState<string | null>(() => taken.get(key) ?? null)
  useEffect(() => {
    const ready = taken.get(key) ?? null
    setSrc(ready)
    if (ready || !code || !canRender3D()) return
    let live = true
    void import('./booth')
      .then(({ portrait }) => portrait(code, shot))
      .then((url) => {
        if (!url) return
        taken.set(key, url)
        if (live) setSrc(url)
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [key, code, shot])
  return src
}

/**
 * The same person as a few flat shapes. Shown while the booth is working, and
 * instead of it where there is no WebGL, so a face is never an empty circle.
 */
export function FlatFace({ avatar, body = false, className }: { avatar: Avatar; body?: boolean; className?: string }) {
  const c = paletteOf(avatar)
  const ink = '#232755'
  return (
    <svg viewBox={body ? '0 0 100 190' : '0 0 100 100'} aria-hidden className={className}>
      {body && (
        <>
          <path d="M32 150h15v32H30zM53 150h15l2 32H53z" fill={c.bottom} />
          <rect x="24" y="176" width="24" height="12" rx="6" fill={c.shoes} />
          <rect x="52" y="176" width="24" height="12" rx="6" fill={c.shoes} />
        </>
      )}
      <path d={body ? 'M28 100c0-14 10-18 22-18s22 4 22 18l6 54H22z' : 'M18 112c0-22 14-30 32-30s32 8 32 30z'} fill={avatar.outer ? c.outer : c.top} />
      {avatar.hair > 0 && <circle cx="50" cy="45" r={avatar.hair === 8 || avatar.hair === 3 ? 41 : 35} fill={c.hair} />}
      <ellipse cx="50" cy="52" rx="32" ry="30" fill={c.skin} />
      {avatar.hair > 0 && <path d="M18 48c0-24 14-34 32-34s32 10 32 34c-8-12-18-16-32-16s-24 4-32 16z" fill={c.hair} />}
      <ellipse cx="38" cy="54" rx="4.5" ry="6" fill={ink} />
      <ellipse cx="62" cy="54" rx="4.5" ry="6" fill={ink} />
      <circle cx="29" cy="63" r="4.5" fill={mix(c.skin, '#e8709a', 0.36)} />
      <circle cx="71" cy="63" r="4.5" fill={mix(c.skin, '#e8709a', 0.36)} />
      <path d="M42 66q8 7 16 0" stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {avatar.hat > 0 && <path d="M16 34c4-24 18-30 34-30s30 6 34 30c-12-6-22-8-34-8s-22 2-34 8z" fill={c.hat} />}
    </svg>
  )
}

/** Somebody's face in a soft tile, on a ground that is always theirs. */
export function Portrait({ avatar, name, className, ground, live = false }: { avatar: Avatar; name?: string; className?: string; ground?: string; live?: boolean }) {
  const code = encodeAvatar(avatar)
  const src = usePortrait(code)
  return (
    <span className={cn('relative inline-grid aspect-square shrink-0', className)} role={name ? 'img' : undefined} aria-label={name}>
      <span className="grid size-full place-items-end overflow-hidden rounded-[34%]" style={{ background: ground ?? GROUNDS[hashOf(code.slice(0, 9)) % GROUNDS.length] }}>
        {src ? <img src={src} alt="" draggable={false} className="size-full object-cover" /> : <FlatFace avatar={avatar} className="size-full" />}
      </span>
      {live && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-[26%] min-h-2.5 min-w-2.5 rounded-full border-2 border-[var(--here-ring,var(--color-paper))] bg-emerald-500" />}
    </span>
  )
}

/** Head to toe, transparent, for standing somebody on something. */
export function Standing({ avatar, name, className }: { avatar: Avatar; name?: string; className?: string }) {
  const src = usePortrait(encodeAvatar(avatar), 'body')
  return src ? <img src={src} alt={name ?? ''} draggable={false} className={cn('object-contain', className)} /> : <FlatFace avatar={avatar} body className={className} />
}

export const isAvatarCode = (code?: string | null) => decodeAvatar(code) !== null
