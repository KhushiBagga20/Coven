import { cloneElement, isValidElement, type ComponentProps, type ReactElement } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { FlipText } from '@/components/ui/FlipText'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  [
    'group/flip relative isolate inline-flex shrink-0 items-center justify-center gap-2',
    'whitespace-nowrap rounded-[1.2rem] font-sans font-medium outline-none',
    /* Only colour and transform transition here. The fill itself is the wash
       element below, which wipes rather than cross-fades. */
    'transition-[color,border-color,box-shadow,transform]',
    'focus-visible:outline-3 focus-visible:outline-offset-3',
    'disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
                /* Also glass, but tinted with the accent so it still reads as the
           primary action rather than as one more transparent pill. */
        primary: 'liquid-btn is-accent font-semibold',
        /* Glass by default. The wash and the border are dropped: the sheen and
           the rim come from `.liquid-btn`, and stacking both reads as muddy. */
        outline:
          'liquid-btn text-chalk',
        ghost:
          'text-mist [--wash:rgb(255_255_255/0.09)] hover:text-chalk active:scale-[0.98]',
        link: 'h-auto overflow-visible rounded-none px-0 text-mist underline-offset-4 hover:text-chalk hover:underline',
      },
      /*
       * Touch first, then tighten.
       *
       * A 36px control is comfortable with a cursor and marginal with a
       * thumb — below the 44px both Apple and Google put the floor at, and
       * the small sizes are exactly the ones that end up in dense bars where
       * a miss is most annoying. So the compact sizes are full-height on a
       * phone and shrink at `sm`, rather than being small everywhere and
       * hardest to hit where hitting them is hardest.
       */
      size: {
        sm: 'h-11 px-4 text-sm sm:h-9 [&_svg]:size-4',
        md: 'h-12 px-6 text-[0.95rem] sm:h-11 [&_svg]:size-4',
        lg: 'h-14 px-8 text-base tracking-[-0.01em] [&_svg]:size-5',
        icon: 'size-11 sm:size-10 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Pass false for the per-letter flip. */
    plain?: boolean
    /**
     * Opt out of the liquid glass.
     *
     * For the navbar, which sits on its own WebGL lens — two refracting
     * surfaces stacked on each other read as smeared, not as thicker glass.
     */
    flat?: boolean
  }

function Button({
  className,
  variant,
  size,
  asChild = false,
  plain = true,
  flat = false,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button'

  /* Stripped by name rather than by branching the variant table, so the glass
     stays the default and opting out is the exception it should be. */
  const surface = flat
    ? cn(
        buttonVariants({ variant, size }).replace(/\bliquid-btn\b|\bis-accent\b/g, ''),
        'border border-white/15 bg-white/5 backdrop-blur-md',
      )
    : buttonVariants({ variant, size })

  /*
   * Only plain strings get the flip. With `asChild` the string is one level
   * down inside the slotted element (usually a <Link>), so it gets swapped in
   * place there. Anything richer is left alone rather than guessed at.
   */
  let content = children
  if (!plain) {
    if (typeof children === 'string') {
      content = <FlipText text={children} />
    } else if (asChild && isValidElement(children)) {
      const slotted = children as ReactElement<{ children?: unknown }>
      if (typeof slotted.props.children === 'string') {
        content = cloneElement(slotted, undefined, <FlipText text={slotted.props.children} />)
      }
    }
  }

  const inner = (
    <>
      {/*
        The hover colour arrives as a wipe from the top edge rather than the
        whole fill cross-fading at once — a flat background swap is what makes
        a hover read as a state toggle instead of a material responding.
      */}
      <span aria-hidden className="button-wash" />
      <span className="relative z-10 inline-flex items-center gap-2">{content}</span>
    </>
  )

  if (asChild && isValidElement(content)) {
    const slotted = content as ReactElement<{ children?: unknown }>
    return (
      <Slot data-slot="button" className={cn(surface, className)} {...props}>
        {cloneElement(
          slotted,
          undefined,
          <>
            <span aria-hidden className="button-wash" />
            <span className="relative z-10 inline-flex items-center gap-2">
              {slotted.props.children as React.ReactNode}
            </span>
          </>,
        )}
      </Slot>
    )
  }

  return (
    <Comp data-slot="button" className={cn(surface, className)} {...props}>
      {inner}
    </Comp>
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
