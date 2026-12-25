import compression from 'compression'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'

import { env } from './config/env.js'

import { errorHandler, notFound } from './middleware/errorHandler.js'
import { apiRoutes } from './routes/index.js'
import { UPLOAD_DIR, UPLOAD_ROUTE } from './services/upload.service.js'
import { tidy } from './utils/text.js'

/*
 * Only sound and pictures-that-move leave the uploads folder.
 *
 * The same folder holds study documents, which are read on the server and
 * never linked to — and some of those are HTML. Served from here, an HTML
 * upload would run as a page on the API's own address, where the session
 * cookie lives, and could act as whoever opened the link. So the route serves
 * the media the app actually plays, and nothing else exists as far as a
 * browser is concerned.
 */
const MEDIA = /\.(mp4|webm|ogg|ogv|mov|m4v|mp3|m4a|aac|oga|opus|wav|flac|weba)$/i
/* A film packaged onto this machine: playlist, segments, captions, poster. */
const HLS = /^\/hls\/[a-z0-9-]+\/(?:[a-z0-9]+\/)?[A-Za-z0-9_.-]+\.(m3u8|m4s|mp4|vtt|jpg)$/
const onlyMedia: express.RequestHandler = (req, res, next) => {
  if (MEDIA.test(req.path) || HLS.test(req.path)) return next()
  res.status(404).end()
}
/* Pieces of a packaged film, and the narrator's lines: named after what is in
   them, so a given name never changes what it holds. */
const UNCHANGING = /[\\/](hls[\\/].+\.(m4s|mp4|vtt|jpg)|narration[\\/][^\\/]+\.mp3)$/

function mediaHeaders(res: express.Response, file: string) {
  /* A file is what its name says it is — never sniffed into something that runs. */
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (UNCHANGING.test(file)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
}

/* A whole playlist at once, or somebody's program with everything it printed. */
const LONG_BODY = /\/(music\/queue\/many|submissions)$/
/* Half an emoji is text no database will take — see `tidy`. */
const reviver = (_key: string, value: unknown) => (typeof value === 'string' ? tidy(value) : value)
const readShort = express.json({ limit: '100kb', reviver })
const readLong = express.json({ limit: '512kb', reviver })

/**
 * The Express application, with no server attached — so tests can import this
 * without opening a port. `server.ts` is what actually listens.
 */
export function createApp() {
  const app = express()

  /*
   * Behind a tunnel or a platform proxy, the real protocol arrives in
   * `X-Forwarded-Proto`. Without trusting it, Express thinks every request is
   * plain HTTP and refuses to set a `Secure` cookie — so sign-in appears to
   * work and then no session is ever stored.
   */
  app.set('trust proxy', 1)

  /*
   * A split deployment is cross-origin by definition. `credentials` is what
   * allows the cookie and the `Authorization` header through; the origin list
   * is explicit rather than `*` because the two cannot be combined.
   */
  app.use(
    cors({
      origin: (origin, done) => {
        // Same-origin requests and curl send no Origin header at all.
        if (!origin) return done(null, true)
        /* Refuse by withholding the headers rather than by throwing. The
           browser blocks it either way, but an error here would surface as a
           500 and bury real failures in the log. */
        done(null, env.clientOrigins.includes(origin.replace(/\/$/, '')))
      },
      credentials: true,
      /* The frontend is on another origin, so a browser asks permission before
         every call it has not asked about lately. That was more than a third
         of all traffic through the tunnel, and each one is a round trip the
         real request waits for. A day is the most any browser will honour. */
      maxAge: 86_400,
    }),
  )

  /* Everything leaves over a home connection, and the tunnel does not compress.
     Only JSON: media is already compressed, and the tutor's reply is a stream
     whose words must not be held back to fill a buffer. */
  app.use(
    '/api',
    compression({
      filter: (_req, res) => /^application\/json\b/.test(String(res.getHeader('Content-Type') ?? '')),
    }),
  )

  app.use((req, res, next) => (LONG_BODY.test(req.path) ? readLong : readShort)(req, res, next))
  app.use(cookieParser())

  /*
   * Uploaded room videos.
   *
   * Static serving gives range requests for free, which a `<video>` element
   * needs in order to seek — without them, scrubbing would re-download from
   * the top every time.
   */
  app.use(UPLOAD_ROUTE, onlyMedia, express.static(UPLOAD_DIR, { maxAge: '1h', dotfiles: 'ignore', setHeaders: mediaHeaders }))

  app.use('/api', apiRoutes)
  app.use('/api', notFound)
  app.use(errorHandler)

  return app
}
