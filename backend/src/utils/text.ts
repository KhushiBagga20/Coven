/**
 * Something a person typed or a file is called, made safe to keep.
 *
 * An emoji is two characters to JavaScript, so cutting text to a length can
 * leave half of one on the end. The database refuses the whole row over it.
 */
export const tidy = (value: string, max = Number.POSITIVE_INFINITY) => value.slice(0, max).toWellFormed()
