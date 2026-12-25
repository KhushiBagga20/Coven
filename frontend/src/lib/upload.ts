import { API_BASE, API_HEADERS, getToken } from '@/lib/config'

/** Thrown when somebody stops their own upload. Not a failure, so nothing should call it one. */
export class UploadStopped extends Error {
  constructor() {
    super('Upload cancelled')
    this.name = 'UploadStopped'
  }
}

/**
 * Send a file to the server.
 *
 * XHR rather than fetch, for `upload.onprogress`: a film is big enough that a
 * spinner with no percentage feels broken. Aborting `signal` stops the bytes
 * there and then, and the server throws away what it had.
 */
export function sendFile<T>(path: string, body: FormData, { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new UploadStopped())
    const request = new XMLHttpRequest()
    const stop = () => request.abort()
    request.open('POST', `${API_BASE}${path}`)
    request.withCredentials = true
    /* Same dual-carrier auth as the fetch client — see lib/config. */
    const token = getToken()
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`)
    for (const [key, value] of Object.entries(API_HEADERS)) request.setRequestHeader(key, value)

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total)
    }
    request.onload = () => {
      /* A static host answers an address it doesn't know with its own page and
         a 200, so the status alone isn't enough: it has to be an answer. */
      let answer: unknown = null
      try {
        answer = JSON.parse(request.responseText)
      } catch {
        /* Not ours. Said below. */
      }
      if (request.status >= 200 && request.status < 300 && answer) return resolve(answer as T)
      reject(new Error(answer && typeof answer === 'object' && 'error' in answer ? String(answer.error) : 'That upload did not work.'))
    }
    request.onerror = () => reject(new Error('That upload failed. Is the server running?'))
    request.onabort = () => reject(new UploadStopped())
    request.onloadend = () => signal?.removeEventListener('abort', stop)
    signal?.addEventListener('abort', stop)
    request.send(body)
  })
}
