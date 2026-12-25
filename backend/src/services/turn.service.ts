import { env } from '../config/env.js'

/**
 * ICE servers, handed to the client at call time.
 *
 * Served from here rather than baked into the frontend bundle for one blunt
 * reason: TURN credentials are credentials. Anything in a `VITE_` variable is
 * compiled into public JavaScript, so shipping a relay password that way
 * publishes it to everyone who loads the page — and relay bandwidth is metered
 * and billable.
 *
 * STUN alone lets two peers find each other when the network allows a direct
 * path. It cannot help when it doesn't: symmetric NAT, carrier-grade NAT on
 * mobile, and most corporate firewalls all refuse one. Those calls need a TURN
 * relay to carry the media, which is why `relay` below is reported honestly
 * instead of pretending STUN is enough.
 */

/** Public STUN. Verified reachable; costs nothing and needs no account. */
const STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun.cloudflare.com:3478',
]

export type IceConfig = {
  iceServers: { urls: string[]; username?: string; credential?: string }[]
  /** False when no relay is configured — cross-network calls will fail. */
  relay: boolean
}

/**
 * Metered hands out short-lived credentials from an API key.
 *
 * Preferred over static ones when available: the credentials the browser sees
 * expire, so a leaked bundle can't be used to burn someone else's quota
 * indefinitely.
 */
async function fromMetered(): Promise<IceConfig['iceServers'] | null> {
  if (!env.turn.meteredApiKey || !env.turn.meteredDomain) return null

  try {
    const response = await fetch(
      `https://${env.turn.meteredDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(env.turn.meteredApiKey)}`,
      { signal: AbortSignal.timeout(6000) },
    )
    if (!response.ok) return null

    const body = (await response.json()) as {
      urls?: string | string[]
      username?: string
      credential?: string
    }[]

    const servers = (Array.isArray(body) ? body : [])
      .map((entry) => ({
        urls: typeof entry.urls === 'string' ? [entry.urls] : (entry.urls ?? []),
        username: entry.username,
        credential: entry.credential,
      }))
      .filter((entry) => entry.urls.length > 0)

    return servers.length > 0 ? servers : null
  } catch {
    /* Falls through to static credentials, then to STUN-only. */
    return null
  }
}

function fromStatic(): IceConfig['iceServers'] | null {
  const urls = env.turn.urls
  if (urls.length === 0) return null

  return [
    {
      urls,
      username: env.turn.username || undefined,
      credential: env.turn.credential || undefined,
    },
  ]
}

/**
 * The last relay credentials Metered gave us.
 *
 * Every person who presses Start or Join asks for these, so each call used to
 * be a round trip to Metered. When that request failed (a slow answer, a rate
 * limit) the person got STUN only, the panel said "no relay", and a call
 * between two networks showed one face and a spinner. Keeping a good answer
 * for a few minutes spares Metered, and reusing an older one when it fails is
 * far better than giving up the relay: the credentials last much longer than
 * this.
 */
let cached: { at: number; servers: NonNullable<IceConfig['iceServers']> } | null = null
const FRESH_MS = 5 * 60_000
const STALE_OK_MS = 60 * 60_000

/** How long Metered is left alone after it fails, rather than have everyone who joins wait for it to fail again. */
const REST_MS = 15_000
let restingUntil = 0

/** One question at a time, whoever is asking. */
let asking: Promise<IceConfig['iceServers'] | null> | null = null
function askMetered() {
  asking ??= fromMetered()
    .then((servers) => {
      if (servers) cached = { at: Date.now(), servers }
      else restingUntil = Date.now() + REST_MS
      return servers
    })
    .finally(() => {
      asking = null
    })
  return asking
}

async function relayFromMetered() {
  const age = cached ? Date.now() - cached.at : Number.POSITIVE_INFINITY
  const resting = Date.now() < restingUntil
  /* Good for a good while yet: use it now, and have a newer one ready for the next call. */
  if (cached && age < STALE_OK_MS) {
    if (age >= FRESH_MS && !resting) void askMetered()
    return cached.servers
  }
  /* With nothing else to offer, a second person asking is worth another try:
     told "no relay", their page believes it for minutes, and the call fails. */
  return resting && env.turn.urls.length > 0 ? null : askMetered()
}

export async function iceConfig(): Promise<IceConfig> {
  const relayServers = (await relayFromMetered()) ?? fromStatic()

  return {
    iceServers: [{ urls: STUN_URLS }, ...(relayServers ?? [])],
    relay: relayServers !== null,
  }
}
