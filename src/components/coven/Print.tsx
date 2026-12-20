import { cn } from '@/lib/utils'

const files = import.meta.glob('../../assets/print/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

/** Every illustration, by name. They are made by `npm run press`. */
const PRINTS = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]))

/** An illustration, plated. Decorative unless given words. */
export function Print({ name, alt = '', className, eager = false, children }: { name: string; alt?: string; className?: string; eager?: boolean; children?: React.ReactNode }) {
  const src = PRINTS.get(name)
  return (
    <span className={cn('plate', className)}>
      {src && <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />}
      {children}
    </span>
  )
}
