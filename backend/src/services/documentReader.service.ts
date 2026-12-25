import path from 'node:path'
import { Worker } from 'node:worker_threads'

import { lane } from '../utils/lane.js'
import type { EmbeddedImage, Extracted } from './extract.service.js'

/**
 * Reading a document without holding anybody else up.
 *
 * Reading is solid arithmetic: a long PDF or a big spreadsheet is seconds of
 * it, and on the main thread those are seconds in which no call, game or film
 * on the server moves. A file made badly, or on purpose, could be minutes, or
 * more memory than the machine has. So each one is read on a thread of its
 * own, one at a time, with a limit on how long and how much — and if it goes
 * past either, that document fails and nothing else notices.
 */

export type ReadRequest = {
  file: string
  mimeType: string
  /** How many of the pictures to bring back, if the document is mostly pictures. */
  pictures: number
}
export type DocumentRead = { extracted: Extracted; images: EmbeddedImage[] }

const TIME_LIMIT_MS = 2 * 60_000
const MEMORY_LIMIT_MB = 768

/* `.ts` when run from source, `.js` once built. */
const READER = new URL(`./documentReader.worker${path.extname(import.meta.filename)}`, import.meta.url)

const inTurn = lane({ width: 1 })

export function readDocument(file: string, mimeType: string, pictures = 0): Promise<DocumentRead> {
  return inTurn(() => read({ file, mimeType, pictures }))
}

function read(request: ReadRequest): Promise<DocumentRead> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(READER, {
      workerData: request,
      resourceLimits: { maxOldGenerationSizeMb: MEMORY_LIMIT_MB },
    })
    const timer = setTimeout(() => {
      reject(new Error('This file took too long to read. A shorter one, or the same document saved as a PDF, may work.'))
      void worker.terminate()
    }, TIME_LIMIT_MS)

    worker.once('message', (read: DocumentRead) => {
      /* Crossing between threads turns a Buffer into a plain array of bytes. */
      resolve({ ...read, images: read.images.map((image) => ({ ...image, bytes: Buffer.from(image.bytes) })) })
    })
    worker.once('error', (cause: NodeJS.ErrnoException) => {
      reject(cause.code === 'ERR_WORKER_OUT_OF_MEMORY' ? new Error('This file is too big to read. Try splitting it into parts.') : cause)
    })
    worker.once('exit', () => {
      clearTimeout(timer)
      /* Does nothing if it answered first, as it should have. */
      reject(new Error('Could not read this file.'))
    })
  })
}
