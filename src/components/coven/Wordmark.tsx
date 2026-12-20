import { cn } from '@/lib/utils'

/**
 * COVEN, with the loop for its O. The same strip as the loader, so the thing
 * people wait with is the thing they recognise.
 */
export function Wordmark({ className, loop = 'var(--color-butter)', shade = 'var(--color-cobalt)' }: { className?: string; loop?: string; shade?: string }) {
  return (
    <span className={cn('font-poster inline-flex items-center', className)} role="img" aria-label="COVEN">
      <span aria-hidden>C</span>
      <Loop aria-hidden className="mx-[0.03em] h-[0.78em] w-[0.78em]" loop={loop} shade={shade} />
      <span aria-hidden>VEN</span>
    </span>
  )
}

export function Loop({ className, loop = 'var(--color-butter)', shade = 'var(--color-cobalt)', ...rest }: { className?: string; loop?: string; shade?: string; 'aria-hidden'?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={className} {...rest}>
      {/* A ring in two colours that trade places: at the left the band simply turns over, at the right it folds. */}
      <path fillRule="evenodd" d="M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0 -96ZM50 33a17 17 0 1 1 0 34a17 17 0 1 1 0 -34Z" fill={loop} />
      <path d="M2 50A48 48 0 0 0 98 50C98 36 92 24 84 16C88 34 80 46 67 50A17 17 0 0 1 33 50C24 60 8 62 2 50Z" fill={shade} />
    </svg>
  )
}
