import { useEffect, useRef, useState } from 'react'
import { Maximize } from 'lucide-react'
import { CovenLoader } from '@/components/mobius/Mobius'
import { BackToGames } from '@/features/party/chrome'
import { API_BASE, API_HEADERS, getToken } from '@/lib/config'

/** A document boundary keeps the original game's input, styles and render loop isolated. */
export function FightKaroStage({ roomId }: { roomId: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const shell = useRef<HTMLElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  useEffect(() => {
    const requests = new Map<number, AbortController>()
    const timeout = window.setTimeout(() => setFailed(true), 45000)
    const lobby = (method: 'PUT' | 'DELETE', keepalive = false) => {
      const token = getToken()
      return fetch(`${API_BASE}/api/fightkaro/lobby?huddleRoom=${encodeURIComponent(roomId)}`, {
        method, credentials: 'include', keepalive,
        headers: { ...API_HEADERS, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      }).catch(() => {})
    }
    /* Keeps this room's match held while the screen is open; a closed tab lets it go within two minutes. */
    const heartbeat = window.setInterval(() => void lobby('PUT'), 30000)
    let ready = false
    const receive = async (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return
      const message = event.data
      if (message?.type === 'fight:loaded') { ready = true; clearTimeout(timeout); setLoaded(true); return }
      /* Only a failure to start is fatal; a stray error mid-fight (a blocked sound, say) must not cover the match. */
      if (message?.type === 'fight:error') { if (!ready) setFailed(true); return }
      if (message?.type === 'fight:abort') { requests.get(message.id)?.abort(); return }
      if (message?.type !== 'fight:request' || !Number.isSafeInteger(message.id)) return
      if (typeof message.path !== 'string' || !/^\/api\/fightkaro\/(ice|room|lobby)(\?[^#]*)?$/.test(message.path)) return
      if (!['GET', 'POST', 'DELETE'].includes(message.method) || requests.size >= 16) return
      const controller = new AbortController()
      requests.set(message.id, controller)
      const deadline = window.setTimeout(() => controller.abort(), 35000)
      const target = frame.current?.contentWindow
      try {
        const token = getToken()
        const response = await fetch(`${API_BASE}${message.path}${message.path.includes('?') ? '&' : '?'}huddleRoom=${encodeURIComponent(roomId)}`, {
          method: message.method, body: message.body, credentials: 'include', signal: controller.signal,
          headers: { ...API_HEADERS, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        })
        const body = await response.json()
        target?.postMessage({ type: 'fight:response', id: message.id, status: response.status, body }, location.origin)
      } catch {
        target?.postMessage({ type: 'fight:response', id: message.id, error: 'Could not reach the game server. Check your connection.' }, location.origin)
      } finally { clearTimeout(deadline); requests.delete(message.id) }
    }
    window.addEventListener('message', receive)
    return () => {
      clearTimeout(timeout); clearInterval(heartbeat); window.removeEventListener('message', receive); requests.forEach(r => r.abort())
      void lobby('DELETE', true)
    }
  }, [attempt, roomId])
  const [src] = useState(() => `/fightkaro/index.html${window.matchMedia('(max-width: 639px)').matches ? '?mobile=1' : ''}`)
  return (
    <section ref={shell} aria-label="FightKaro" className="night relative flex h-full flex-col bg-void text-chalk" data-lenis-prevent>
      <header className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5">
        <BackToGames label className="btn btn-small btn-quiet" />
        <button className="btn btn-small btn-quiet" onClick={() => { setFullscreenError(false); if (!shell.current?.requestFullscreen) setFullscreenError(true); else void shell.current.requestFullscreen().catch(() => setFullscreenError(true)) }}><Maximize aria-hidden size={18} /> Full screen</button>
      </header>
      {fullscreenError && <p role="status" className="px-5 pb-2">This browser won’t go full screen. You can keep playing here.</p>}
      <div className="relative min-h-0 flex-1">
        {!loaded && !failed && <CovenLoader mood="game" tone="night" className="absolute inset-0" />}
        <iframe key={attempt} ref={frame} title="Sansad Showdown fighting game" src={src} className="h-full w-full border-0" allow="autoplay; fullscreen; clipboard-write" onLoad={() => frame.current?.contentWindow?.focus()} />
        {failed && <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center bg-void p-6 text-center"><p className="title title-l">The ring didn’t load</p><p className="mt-4 text-mist">Check your connection, then try again.</p><button className="btn btn-ink mt-6" onClick={() => { setFailed(false); setLoaded(false); setAttempt(a => a + 1) }}>Try again</button></div>}
      </div>
    </section>
  )
}
