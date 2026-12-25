import { z } from 'zod'

import { tidy } from '../utils/text.js'
import { MUSIC_SOURCES } from './music.service.js'

const words = (max: number) => z.string().trim().max(max).transform((value) => tidy(value))

/**
 * A song as a client describes it, however it arrives: added to the queue,
 * saved, put in a playlist, or played on the spot over the socket.
 *
 * A day is the longest anything can last. Nothing real is longer, and the
 * database cannot hold just any number.
 */
export const trackBody = z.object({
  source: z.enum(MUSIC_SOURCES),
  ref: z.string().trim().min(1).max(600),
  title: z.string().trim().min(1).max(300).transform((value) => tidy(value)),
  artist: words(200).nullable().optional(),
  album: words(200).nullable().optional(),
  artwork: z.string().trim().max(600).nullable().optional(),
  duration: z.number().int().positive().max(86_400).nullable().optional(),
})
