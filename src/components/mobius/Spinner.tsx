import { cn } from '@/lib/utils'
import { MobiusMark } from './Mobius'

/**
 * The loop where a spinner would go: inside a button, beside a line of text.
 * Takes the box it is given and fills it out, since the loop is wider than tall.
 */
export function Spinner({ className, size }: { className?: string; size?: number; 'aria-hidden'?: boolean }) {
  return (
    <span aria-hidden className={cn('inline-grid size-5 shrink-0 place-items-center', className)} style={size ? { width: size, height: size } : undefined}>
      <MobiusMark className="h-[95%] w-[170%] max-w-none" />
    </span>
  )
}
