import { cn } from '@/lib/utils'
import { BONE, SUITS } from '@/features/deck/inks'
import { backOf, bustUrl, useArt } from './drawing'
import { lookFor, type Look } from './look'

/** Head and shoulders, filling whatever it's put in. */
export function Bust({ look, className }: { look: Look; className?: string }) {
  const art = useArt()
  return (
    <span className={cn('block overflow-hidden', className)} style={{ background: backOf(look) }}>
      {art && <img src={bustUrl(look, art)} alt="" draggable={false} className="size-full object-cover object-top" />}
    </span>
  )
}

/** Somebody, at the size of a name: their face on their colour. `live` adds the dot for being here. */
export function Face({ look, name, className, live = false }: { look: Look; name?: string; className?: string; live?: boolean }) {
  return (
    <span className={cn('relative inline-block aspect-square shrink-0', className)} role={name ? 'img' : undefined} aria-label={name}>
      <Bust look={look} className="size-full rounded-[28%]" />
      {live && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 size-[30%] min-h-2.5 min-w-2.5 rounded-full border-2 border-void bg-candle" />}
    </span>
  )
}

/** Somebody on a card of their own, for when there's something to win. */
export function PersonCard({ look, name, className }: { look: Look; name?: string; className?: string }) {
  const art = useArt()
  const back = backOf(look)
  return (
    <span role={name ? 'img' : undefined} aria-label={name} className={cn('block aspect-[5/7] overflow-hidden rounded-[8%/5.7%] p-[5.5%]', className)} style={{ background: back === BONE ? SUITS.diamonds.stock : BONE }}>
      <span className="block size-full overflow-hidden rounded-[5%/3.6%]" style={{ background: back }}>
        {art && <img src={bustUrl(look, art, 'card')} alt="" draggable={false} className="size-full object-cover object-bottom" />}
      </span>
    </span>
  )
}

/**
 * Who is who, for screens that only know an id.
 *
 * Games, calls and the queue get people from the server as `{ id, name }`. The
 * space knows the rest, so it notes it here as presence changes, and any seat
 * at any table can show the right face without threading it through ten games.
 */
const known = new Map<string, Look>()
export function noteLooks(people: { id: string; look: Look }[]) {
  for (const person of people) known.set(person.id, person.look)
}
export function FaceOf({ id, name, className }: { id: string; name?: string; className?: string }) {
  return <Face look={known.get(id) ?? lookFor(id)} name={name} className={className} />
}
export function CardOf({ id, name, className }: { id: string; name?: string; className?: string }) {
  return <PersonCard look={known.get(id) ?? lookFor(id)} name={name} className={className} />
}
