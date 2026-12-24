import { cn } from '@/lib/utils'

/** The mark: a knight on a card, tipped as if it has just been dealt. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <g transform="rotate(-8 32 32)">
        <rect x="11" y="4" width="42" height="56" rx="8" fill="var(--color-bone)" />
        <g transform="translate(15 13) scale(0.33)">
          <path d="M39 3l10 9c19 1 32 17 31 37-1 5-3 8-4 11H35c1-8 8-12 10-20-6 4-12 7-18 8-9 1-14-6-10-13l16-19c0-5 2-9 6-13Z" fill="var(--color-hearts)" />
          <path d="M30 58h48a5 5 0 0 1 0 10H30a5 5 0 0 1 0-10ZM38 72h32c1 16 5 26 12 34H26c7-8 11-18 12-34Z" fill="var(--color-press)" />
        </g>
      </g>
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('title inline-flex items-center gap-[0.28em] font-black uppercase leading-none', className)}><Mark className="size-[1.35em]" /><span>Coven</span></span>
}
