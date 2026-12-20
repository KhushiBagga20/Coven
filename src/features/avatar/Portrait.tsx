import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils'
import { canRender3D } from '@/lib/webgl'
import type { Shot } from './booth'
import { encodeAvatar, hashOf, mix, paletteOf } from './codec'
import type { Avatar } from './options'

const GROUNDS = ['var(--color-sky)', 'var(--color-gold)', 'var(--color-sage)', 'var(--color-pink)', 'var(--color-card)', 'var(--color-lilac)']
export const groundOf = (code: string) => GROUNDS[hashOf(code.slice(0, 9)) % GROUNDS.length]!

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
 * The same person as a few flat shapes: for the moment before their picture is
 * taken, and for browsers that cannot take one.
 */
export function FlatFace({ avatar, body = false, className }: { avatar: Avatar; body?: boolean; className?: string }) {
  const c = paletteOf(avatar)
  const line = mix(c.skin, avatar.skin >= 5 ? '#f1e7cb' : '#16130f', 0.7)
  const big = avatar.hair === 8 || avatar.hair === 3
  return (
    <svg viewBox={body ? '0 0 100 250' : '0 0 100 100'} aria-hidden className={className}>
      {body && (
        <>
          <path d="M35 128h13v104H37zM52 128h13l-2 104H52z" fill={c.bottom} />
          <path d="M34 232h15v8H32zM51 232h15l2 8H51z" fill={c.shoes} />
        </>
      )}
      <path d={body ? 'M33 78q17-8 34 0l7 58H26z' : 'M20 104c0-18 12-26 30-26s30 8 30 26z'} fill={avatar.outer ? c.outer : c.top} />
      <path d="M44 62h12v18H44z" fill={c.skin} />
      {avatar.hair > 0 && <ellipse cx="50" cy="38" rx={big ? 33 : 23} ry={big ? 31 : 25} fill={c.hair} />}
      <path d="M31 40c0-16 8-22 19-22s19 6 19 22c0 18-9 32-19 32S31 58 31 40z" fill={c.skin} />
      {avatar.hair > 0 && <path d="M30 40c-2-20 8-26 20-26s22 6 20 26c-4-10-10-13-20-13s-16 3-20 13z" fill={c.hair} />}
      <path d="M37 42q5-4 9 0M54 42q5-4 9 0M50 43v10M44 60q6 4 12 0" stroke={line} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {avatar.hat > 0 && <path d="M27 30c2-18 12-24 23-24s21 6 23 24z" fill={c.hat} />}
    </svg>
  )
}

/** Somebody's face in a round plate, on a ground that is always theirs. */
export function Portrait({ avatar, name, className, ground, live = false }: { avatar: Avatar; name?: string; className?: string; ground?: string; live?: boolean }) {
  const code = encodeAvatar(avatar)
  const src = usePortrait(code)
  return (
    <span className={cn('relative inline-block aspect-square shrink-0', className)} role={name ? 'img' : undefined} aria-label={name}>
      <span className="block size-full overflow-hidden rounded-full border-[1.5px] border-press" style={{ background: ground ?? groundOf(code) }}>
        {src ? <img src={src} alt="" draggable={false} className="size-full object-cover" /> : <FlatFace avatar={avatar} className="size-full" />}
      </span>
      {live && <span aria-hidden className="absolute bottom-0 right-0 size-[28%] min-h-2.5 min-w-2.5 rounded-full border-2 border-void bg-[#1f9d63]" />}
    </span>
  )
}

/** Head to toe, transparent, for standing somebody in a picture. */
export function Standing({ avatar, name, className }: { avatar: Avatar; name?: string; className?: string }) {
  const src = usePortrait(encodeAvatar(avatar), 'body')
  return src ? <img src={src} alt={name ?? ''} draggable={false} className={cn('object-contain object-bottom', className)} /> : <FlatFace avatar={avatar} body className={className} />
}
