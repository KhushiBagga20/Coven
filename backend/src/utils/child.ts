import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { constants, setPriority } from 'node:os'

/** Heavy work this server has started and must not leave behind it. */
const running = new Set<ChildProcessWithoutNullStreams>()

/**
 * Start a long, hungry program without letting it get in anyone's way.
 *
 * This one process carries every call, game and film on the server, and an
 * encoder will take every core it is given. At the lowest priority it still
 * uses whatever is spare, and gives way the moment somebody talks.
 */
export function spawnQuietly(command: string, args: string[]) {
  const child = spawn(command, args)
  running.add(child)
  child.once('close', () => running.delete(child))
  child.once('error', () => running.delete(child))
  try {
    if (child.pid) setPriority(child.pid, constants.priority.PRIORITY_LOW)
  } catch {
    /* Already finished, or not allowed to. It runs either way. */
  }
  return child
}

/* Left alone they would carry on without the server they were for. Done at the
   very last moment, so that nothing takes it for the work itself failing. */
process.on('exit', () => {
  for (const child of running) child.kill('SIGKILL')
})
