/**
 * Do a few things at a time, and the rest in the order they were asked for.
 *
 * For work that takes the whole machine — reading a book, compiling somebody's
 * program. Ten at once finish no sooner than ten in turn, and meanwhile
 * nothing else on the server gets a look in.
 *
 * `waiting` caps the queue: past it, `full` is thrown straight away, which is
 * kinder than an answer that arrives after the person has given up.
 */
export function lane(options: { width: number; waiting?: number; full?: () => Error }) {
  const queue: (() => void)[] = []
  let running = 0

  return async function inTurn<T>(job: () => Promise<T>): Promise<T> {
    if (running >= options.width) {
      if (options.full && queue.length >= (options.waiting ?? Number.POSITIVE_INFINITY)) throw options.full()
      /* Whoever finishes hands over its place, so nobody arriving between the two can take it. */
      await new Promise<void>((resolve) => queue.push(resolve))
    } else {
      running += 1
    }
    try {
      return await job()
    } finally {
      const next = queue.shift()
      if (next) next()
      else running -= 1
    }
  }
}
