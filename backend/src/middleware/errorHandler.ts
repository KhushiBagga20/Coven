import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

import { report } from '../utils/contain.js'
import { HttpError } from '../utils/HttpError.js'

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Unknown endpoint' })
}

/**
 * What a request did wrong, when it was Express or the upload reader that
 * turned it away. They throw their own kinds of error, each carrying a 4xx of
 * its own, and none of them is a bug here.
 */
function refusal(error: unknown): { status: number; message: string } | null {
  if (!(error instanceof Error)) return null
  const { status, type, code } = error as Error & { status?: unknown; type?: unknown; code?: unknown }

  if (error.name === 'MulterError') {
    return code === 'LIMIT_FILE_SIZE'
      ? { status: 413, message: 'That file is too big.' }
      : { status: 400, message: 'That upload could not be read. Send one file at a time.' }
  }
  if (typeof status !== 'number' || status < 400 || status > 499) return null
  if (type === 'entity.too.large') return { status, message: 'That is too much to send in one go.' }
  if (type === 'entity.parse.failed') return { status, message: 'That request was not valid.' }
  return { status, message: 'That request could not be read.' }
}

/**
 * Expected failures are thrown as HttpError by the services and become their
 * own status. Anything else is a bug: it gets logged in full server-side and
 * the client only ever sees a generic message.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  /* The answer has already begun. Express ends the connection from here, which
     is the only way left to say that it went wrong. */
  if (res.headersSent) {
    report(`${req.method} ${req.path} failed part way through`, error)
    return next(error)
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }

  /* A request that did not pass validation is the caller's mistake, and it
     should say which part — not arrive as a 500 that reads like a crash. */
  if (error instanceof ZodError) {
    const issue = error.issues[0]
    const where = issue?.path.length ? `${issue.path.join('.')}: ` : ''
    res.status(400).json({ error: issue ? `${where}${issue.message}` : 'That request was not valid.' })
    return
  }

  const refused = refusal(error)
  if (refused) {
    res.status(refused.status).json({ error: refused.message })
    return
  }

  report(`${req.method} ${req.path} failed`, error)
  res.status(500).json({ error: 'Something went wrong' })
}
