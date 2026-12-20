import { avatarFor } from './codec'
import type { Avatar } from './options'
import { Portrait } from './Portrait'

/**
 * Who everybody is dressed as, for screens that only know an id.
 *
 * Games, calls and the queue get people from the server as `{ id, name }`. The
 * space knows the rest, so it notes it here as presence changes, and any seat
 * at any table can show the right face without threading characters through
 * ten games' worth of props.
 */
const known = new Map<string, Avatar>()

export function noteAvatars(people: { id: string; avatar: Avatar }[]) {
  for (const person of people) known.set(person.id, person.avatar)
}

/** Somebody's face, from nothing but their id. */
export function FaceOf({ id, name, className }: { id: string; name?: string; className?: string }) {
  return <Portrait avatar={known.get(id) ?? avatarFor(id)} name={name} className={className} />
}
