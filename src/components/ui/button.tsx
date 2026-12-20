import type { ComponentProps } from 'react'
import { Slot } from '@radix-ui/react-slot'

import { cn } from '@/lib/utils'

const VARIANTS = { primary: 'btn-ink', outline: '', ghost: 'btn-quiet', link: 'btn-quiet link' } as const
const SIZES = { sm: 'btn-small', md: '', lg: 'min-h-14 px-8 text-[1.1rem]', icon: 'btn-icon' } as const

/** A button, for screens that would rather say what it is than what it looks like. */
export function Button({ className, variant = 'primary', size = 'md', asChild = false, ...props }: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; asChild?: boolean; plain?: boolean; flat?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  const { plain: _plain, flat: _flat, ...rest } = props
  return <Comp className={cn('btn', VARIANTS[variant], SIZES[size], className)} {...rest} />
}
