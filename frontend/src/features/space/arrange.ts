/** The room under a pair of feet: a name in the back, and React as well in the front row, where you are. */
const [FRONT_REM, BACK_REM] = [4.7, 3.2]
/** Between one person and the next. Close enough to be together. */
const APART = 14

/**
 * How everyone stands: how tall, and in how many rows.
 *
 * Tried one row, then two, then three, and whichever makes people biggest
 * wins. So two friends fill the table as well as twelve do, and opening the
 * chat, or a smaller window, moves everybody up rather than leaving a gap.
 */
export function arrange(widths: number[], room: { width: number; height: number }, rem: number, least: number) {
  let best = { tall: 0, across: widths.length, widest: 1 }
  for (let rows = 1; rows <= Math.min(3, widths.length); rows += 1) {
    const across = Math.ceil(widths.length / rows)
    let widest = 0
    for (let from = 0; from < widths.length; from += across) {
      const row = widths.slice(from, from + across)
      widest = Math.max(widest, row.reduce((sum, width) => sum + width, 0))
    }
    const tall = Math.min((room.width - APART * (across - 1)) / widest, (room.height - FRONT_REM * rem - (rows - 1) * (BACK_REM * rem + 4)) / rows)
    if (tall > best.tall) best = { tall, across, widest }
  }
  const tall = Math.floor(Math.max(least, best.tall))
  /* With width to spare, a little more of it between people. */
  const spare = (room.width - tall * best.widest) / (best.across + 1)
  return { tall, across: best.across, apart: Math.max(APART, Math.min(5 * rem, spare * 0.4)) }
}
