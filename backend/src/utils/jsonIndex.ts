import { readFile, rename, stat, writeFile } from 'node:fs/promises'

import { report } from './contain.js'

/**
 * A small list kept in a file, safe to change from several places at once.
 *
 * Changes wait their turn: each used to read the file, add its own line and
 * write the lot back, so two at the same moment lost one of them. They are
 * written beside the real file and moved over it, so a power cut leaves the
 * old list or the new one and never half of either.
 *
 * Held in memory between changes, and read again only when the file itself
 * has changed — `npm run publish` writes to the same one from outside.
 */
export function jsonIndex<T>(file: () => string) {
  type Index = Record<string, T>
  let held: { stamp: string; index: Index } | null = null
  let turn: Promise<unknown> = Promise.resolve()

  async function read(): Promise<Index> {
    let stamp: string
    try {
      const info = await stat(file())
      stamp = `${info.mtimeMs}:${info.size}:${info.ino}`
    } catch {
      /* Not there: nothing has been listed yet, which is perfectly ordinary. */
      return {}
    }
    if (held?.stamp === stamp) return held.index

    try {
      const index = JSON.parse(await readFile(file(), 'utf8')) as Index
      held = { stamp, index }
      return index
    } catch (cause) {
      /* Kept, not written over: whatever is still legible in it is the only
         record of what it listed. */
      report(`${file()} could not be read, so it was set aside`, cause)
      await rename(file(), `${file()}.damaged-${Date.now()}`).catch(() => undefined)
      return {}
    }
  }

  function change(edit: (index: Index) => void): Promise<void> {
    const mine = turn.then(async () => {
      const index = { ...(await read()) }
      edit(index)
      const fresh = `${file()}.tmp`
      await writeFile(fresh, JSON.stringify(index, null, 2))
      await rename(fresh, file())
      held = null
    })
    turn = mine.catch(() => undefined)
    return mine
  }

  return { read, change }
}
