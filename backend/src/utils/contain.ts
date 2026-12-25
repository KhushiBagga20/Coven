import type { Socket } from 'socket.io'

/**
 * Note a failure that has nowhere else to go. Never throws, whatever it is handed.
 *
 * Written out by hand rather than by handing the value to `console.error`:
 * `util.inspect` walks property descriptors and throws on some of them, and an
 * error handler that throws while reporting an error hides the one that
 * mattered. That has happened here, and it took reading the stack to find.
 */
export function report(where: string, cause: unknown) {
  try {
    console.error(`[coven] ${where}:`, cause instanceof Error ? (cause.stack ?? cause.message) : cause)
  } catch {
    console.error(`[coven] ${where}: a thrown value could not be printed`)
  }
}

/**
 * Keep one person's failed event from being everybody's problem.
 *
 * Every room on this server lives in this one process. A socket handler that
 * throws — a database hiccup in the middle of a chat message, a field that
 * arrived as the wrong shape — is not caught by anything above it, so Node's
 * answer is to end the process, and every call, game and film ends with it.
 *
 * Wrapped here, once, for every handler on the connection rather than by
 * remembering a try/catch in each of a hundred of them. The person who sent
 * the event is told it failed when they asked for an answer; without that
 * their button would wait for a reply that is never coming.
 */
export function contain(socket: Socket) {
  const listen = socket.on.bind(socket) as (event: string, handler: (...args: unknown[]) => void) => Socket

  socket.on = ((event: string, handler: (...args: unknown[]) => unknown) =>
    listen(event, async (...args) => {
      try {
        await handler.apply(socket, args)
      } catch (cause) {
        report(`socket "${event}" failed`, cause)
        const ack = args.at(-1)
        if (typeof ack === 'function') ack({ ok: false, error: 'Something went wrong. Try that again.' })
      }
    })) as Socket['on']
}
