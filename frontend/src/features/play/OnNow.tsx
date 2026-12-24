import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'

/** The room is already doing something, and this is the way in. Red, because it's the thing to press. */
export function OnNow({ card, title, line, action, disabled, onClick, href }: { card: ReactNode; title: ReactNode; line: ReactNode; action: string; disabled?: boolean; onClick?: () => void; href?: string }) {
  const look = 'arrive group mx-auto flex w-full max-w-3xl items-center gap-4 rounded-[1.1rem] bg-hearts p-3 pr-5 text-left text-bone transition-[scale] duration-300 ease-(--spring) hover:scale-[1.015] active:scale-[0.98] disabled:opacity-60 sm:gap-5'
  const inside = <>
    <span className="shrink-0">{card}</span>
    <span className="min-w-0 flex-1"><span className="block">{line}</span><span className="title title-m line-clamp-2 pb-0.5">{title}</span></span>
    <span className="flex shrink-0 items-center gap-2 font-semibold"><span className="max-sm:sr-only">{action}</span> <ArrowRight aria-hidden className="size-5 transition-transform duration-300 ease-(--spring) group-hover:translate-x-1" /></span>
  </>
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={look}>{inside}</a>
    : <button type="button" disabled={disabled} onClick={onClick} className={look}>{inside}</button>
}
