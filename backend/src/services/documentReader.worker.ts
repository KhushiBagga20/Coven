import { parentPort, workerData } from 'node:worker_threads'

import { extract, imagesFrom, pictureHeavy } from './extract.service.js'
import type { DocumentRead, ReadRequest } from './documentReader.service.js'

/** One document, read on a thread of its own. See documentReader.service.ts. */
const { file, mimeType, pictures } = workerData as ReadRequest

const extracted = await extract(file, mimeType)
const images = pictures > 0 && pictureHeavy(extracted, 4) ? await imagesFrom(file, mimeType, pictures) : []

parentPort!.postMessage({ extracted, images } satisfies DocumentRead)
