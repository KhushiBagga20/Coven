import { Pip } from '@/features/deck/pieces'
import { SUIT_ORDER, SUITS } from '@/features/deck/inks'

/** A band of words across the page, a little crooked. Stops while you read it. */
export function Ribbon({ items }: { items: string[] }) {
  const row = items.map((item, i) => {
    const suit = SUIT_ORDER[i % SUIT_ORDER.length]!
    return <span key={item} className="flex items-center gap-7 pr-7"><span>{item}</span><span style={{ color: SUITS[suit].ink }}><Pip suit={suit} className="size-6" /></span></span>
  })
  return (
    <div aria-hidden className="overflow-x-clip py-6">
      <div className="ribbon title -mx-4 -rotate-[1.4deg] bg-bone py-3.5 text-[clamp(1.2rem,2.2vw,1.65rem)] font-extrabold text-press">
        <div className="flex w-max whitespace-nowrap">{[0, 1].map((copy) => <span key={copy} className="flex shrink-0">{row}{row}</span>)}</div>
      </div>
    </div>
  )
}
