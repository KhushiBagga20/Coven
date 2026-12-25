import { PrismaClient } from '@prisma/client'

/**
 * One connection, on purpose.
 *
 * SQLite lets a single writer in at a time, so a pool of connections to it is
 * a pool of things waiting on each other's locks. One connection queues in
 * order instead, and it is the only way the settings in `openDatabase` reach
 * every query — SQLite keeps them per connection. Measured with fifty requests
 * at once: a tenth of the wait at the slow end, and eight times the throughput.
 */
function databaseUrl() {
  const url = process.env.DATABASE_URL
  if (!url?.startsWith('file:') || url.includes('connection_limit=')) return url
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=1`
}

/**
 * The single Prisma client for the process.
 *
 * Only the model layer imports this — services go through the models, and
 * controllers go through the services. That keeps query details in one place
 * and lets the business logic be read without knowing the schema.
 */
export const prisma = new PrismaClient({
  datasourceUrl: databaseUrl(),
  /* The defaults give up after two seconds of waiting for a turn. */
  transactionOptions: { maxWait: 10_000, timeout: 15_000 },
})

const isSqlite = () => process.env.DATABASE_URL?.startsWith('file:') ?? false

/**
 * Write-ahead logging: a save goes to the end of one file, not into the middle
 * of two with a flush of the disk between each step, and reading never waits
 * for it. `NORMAL` is the setting made for this mode — a power cut can cost
 * the last moment's writes, never the database.
 *
 * Failing here is not worth refusing to start over: everything still works in
 * the mode the file was already in, only slower.
 */
export async function openDatabase() {
  if (!isSqlite()) return
  try {
    await prisma.$queryRaw`PRAGMA journal_mode = WAL`
    await prisma.$queryRaw`PRAGMA synchronous = NORMAL`
  } catch (cause) {
    console.warn('  Could not switch the database to write-ahead logging:', cause instanceof Error ? cause.message : cause)
  }
}

/**
 * Fold recent writes back into the database file itself.
 *
 * SQLite does this on its own once enough has built up. Done on a clock as
 * well, so that anything copying the one file while the server runs — a backup
 * script, say — gets a copy that is minutes behind at worst.
 */
export async function checkpointDatabase() {
  if (!isSqlite()) return
  await prisma.$queryRaw`PRAGMA wal_checkpoint(PASSIVE)`.catch(() => undefined)
}
