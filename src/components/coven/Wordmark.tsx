import { cn } from '@/lib/utils'

/** The loop: a ring that turns over once on its way round. */
export function Loop({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <path fillRule="evenodd" d="M50 3a47 47 0 1 0 0 94a47 47 0 1 0 0 -94ZM50 34a16 16 0 1 1 0 32a16 16 0 1 1 0 -32Z" fill="currentColor" />
      <path d="M3 50A47 47 0 0 0 97 50C97 36 92 24 83 16C87 34 79 46 66 50A16 16 0 0 1 34 50C25 60 9 62 3 50Z" fill="var(--color-ultra)" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('title inline-flex items-center gap-[0.28em] leading-none', className)}>
      <Loop className="size-[0.92em]" />
      <span>Coven</span>
    </span>
  )
}
