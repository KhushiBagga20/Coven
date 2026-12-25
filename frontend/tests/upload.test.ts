import { sendFile, UploadStopped } from '@/lib/upload'

class FakeRequest {
  static last: FakeRequest
  upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {}
  status = 200
  responseText = ''
  aborted = false
  onload?: () => void
  onerror?: () => void
  onabort?: () => void
  onloadend?: () => void
  constructor() { FakeRequest.last = this }
  open() {}
  setRequestHeader() {}
  send() {}
  abort() { this.aborted = true; this.onabort?.(); this.onloadend?.() }
  answer(status: number, text: string) { this.status = status; this.responseText = text; this.onload?.(); this.onloadend?.() }
}

beforeEach(() => { (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeRequest })

test('stopping an upload stops the bytes, and says so rather than failing', async () => {
  const stopper = new AbortController()
  const going = sendFile('/x', new FormData(), { signal: stopper.signal })
  stopper.abort()
  await expect(going).rejects.toBeInstanceOf(UploadStopped)
  expect(FakeRequest.last.aborted).toBe(true)
})

test('it says how far it has got, and hands back the answer', async () => {
  const seen: number[] = []
  const going = sendFile<{ ok: boolean }>('/x', new FormData(), { onProgress: (fraction) => seen.push(fraction) })
  FakeRequest.last.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 })
  FakeRequest.last.answer(200, '{"ok":true}')
  await expect(going).resolves.toEqual({ ok: true })
  expect(seen).toEqual([0.25])
})

test('the server’s own reason is the one shown, and a page instead of an answer is a failure', async () => {
  const refused = sendFile('/x', new FormData())
  FakeRequest.last.answer(413, '{"error":"Too big."}')
  await expect(refused).rejects.toThrow('Too big.')
  const lost = sendFile('/x', new FormData())
  FakeRequest.last.answer(200, '<!doctype html>')
  await expect(lost).rejects.toThrow('did not work')
})
