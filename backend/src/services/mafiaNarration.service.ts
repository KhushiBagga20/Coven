import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { env } from '../config/env.js'
import * as azure from './azure.service.js'
import * as speech from './speech.service.js'
import { UPLOAD_DIR, UPLOAD_ROUTE } from './upload.service.js'
import { ARCS } from '../games/mafia.arcs.js'
import { first } from '../games/mafia.roles.js'

/**
 * The narrator of Mafia, in whichever story the table is playing.
 *
 * Fixed moments (the opening, nightfall, the vote) are written by hand and
 * voiced once — the audio is cached by its words, so they cost nothing after
 * the first game. The moments that depend on what happened (who died, who
 * hanged, who won) are written fresh by the model from the facts, in the
 * voice of a 1950s film narrator, and voiced on the spot.
 *
 * Nothing here can hold the game up: the model gets a few seconds, the voice
 * a few more, and the hand-written line the game already has is used if
 * either is late. The story never reveals more than the table already knows.
 */

export type NarrationKind = 'prologue' | 'intro' | 'nightfall' | 'dawn' | 'vote' | 'defence' | 'judgement' | 'verdict' | 'acquitted' | 'spared' | 'epilogue'

export type NarrationFacts = {
  round?: number
  victim?: string | null
  /** Only when the table is allowed to know it. */
  victimRole?: string | null
  saved?: boolean
  alive?: number
  votes?: number
  jester?: boolean
  wasFamily?: boolean
  winner?: 'town' | 'family' | 'jester' | null
  familyNames?: string[]
  survivors?: string[]
}

/** A deep, unhurried film-noir storyteller. */
export const NARRATOR_VOICE = 'en-US-AndrewMultilingualNeural'
const DELIVERY: speech.Delivery = { rate: '-12%', pitch: '-6%', pause: 480 }

const WRITE_MS = 4_000
const VOICE_MS = 7_000
const FOLDER = path.join(UPLOAD_DIR, 'narration')

/* Routine beats are hand-written and cached; only the moments that change the story are written fresh. */
const STATIC: NarrationKind[] = ['prologue', 'intro', 'nightfall', 'vote', 'defence', 'judgement', 'acquitted', 'spared']

function within<T>(ms: number, work: Promise<T>): Promise<T | null> {
  return Promise.race([work, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]).catch(() => null)
}

/** Somebody who can read a line aloud. `signature` is everything that changes how it sounds. */
type Reader = { signature: string; read: (text: string) => Promise<Buffer | null> }

/* Speech, not music: at twice this nobody hears a difference, and everybody
   at the table is sent it at once. */
const ELEVEN_FORMAT = 'mp3_44100_64'
let elevenRestsUntil = 0

/**
 * ElevenLabs, when there is a key: a storyteller rather than a newsreader.
 * Slightly slowed, a touch of style, stable enough not to wander between lines.
 */
const elevenLabs: Reader = {
  signature: `eleven|${env.elevenlabs.voice}|${env.elevenlabs.model}|${ELEVEN_FORMAT}`,
  async read(text) {
    const { key, voice, model } = env.elevenlabs
    if (!key || Date.now() < elevenRestsUntil) return null
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=${ELEVEN_FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.92 },
      }),
      signal: AbortSignal.timeout(VOICE_MS),
    })
    if (response.ok) return Buffer.from(await response.arrayBuffer())

    /* A bad key or an empty account will be no different by the next line, and
       asking anyway kept the table waiting for the answer every time. */
    const refused = [401, 402, 403].includes(response.status)
    if (refused) elevenRestsUntil = Date.now() + 60 * 60_000
    else if (response.status === 429) elevenRestsUntil = Date.now() + 60_000
    console.warn(
      `[mafia] ElevenLabs answered ${response.status}; using Azure speech${refused ? '. Check the key and the credits — it will be tried again in an hour' : ''}`,
    )
    return null
  },
}

const azureSpeech: Reader = {
  signature: `azure|${NARRATOR_VOICE}|${DELIVERY.rate}|${DELIVERY.pitch}`,
  read: async (text) => (speech.configured() ? speech.speak(text, NARRATOR_VOICE, DELIVERY) : null),
}

/** The line, read by the first of them who can. */
async function voice(text: string): Promise<string | null> {
  return (await voicedBy(elevenLabs, text)) ?? (await voicedBy(azureSpeech, text))
}

/** The same words in the same voice are the same file: voiced once, and kept for as long as games use it. */
async function voicedBy({ signature, read }: Reader, text: string): Promise<string | null> {
  const name = `${createHash('sha1').update(`${signature}|${text}`).digest('hex')}.mp3`
  const file = path.join(FOLDER, name)
  const url = `${UPLOAD_ROUTE}/narration/${name}`

  const now = new Date()
  const known = await utimes(file, now, now).then(() => true, () => false)
  if (known) return url

  const audio = await within(VOICE_MS, read(text))
  if (!audio) return null
  await mkdir(FOLDER, { recursive: true })
  /* Under its own name only once it is whole, or a table could be sent half a line. */
  const partial = path.join(FOLDER, `${randomUUID()}.part`)
  await writeFile(partial, audio)
  await rename(partial, file)
  void clearOut().catch(() => undefined)
  return url
}

/* Most lines name who died that night, and will never be said again. */
const KEEP_MS = 30 * 24 * 60 * 60_000
let clearedAt = 0

async function clearOut() {
  if (Date.now() - clearedAt < 60 * 60_000) return
  clearedAt = Date.now()
  for (const name of await readdir(FOLDER)) {
    const file = path.join(FOLDER, name)
    const { mtimeMs } = await stat(file)
    if (Date.now() - mtimeMs > KEEP_MS) await rm(file, { force: true })
  }
}

export function brief(kind: NarrationKind, facts: NarrationFacts): string {
  const f = facts
  switch (kind) {
    case 'dawn':
      return f.victim
        ? `Morning after night ${f.round}. ${first(f.victim)} was murdered by the Family overnight${f.victimRole ? ` — they were ${f.victimRole}` : ' (do not say who or what they were beyond their name)'}. ${f.alive} people are still alive.`
        : f.saved
          ? `Morning after night ${f.round}. The Family tried to kill someone, but that person was saved in the nick of time. Do NOT say who was targeted or who saved them, or that a doctor exists. ${f.alive} still alive.`
          : `Morning after night ${f.round}. Nobody died; the night was eerily quiet. ${f.alive} still alive.`
    case 'verdict':
      return f.jester
        ? `The town voted to hang ${first(f.victim ?? 'someone')} with ${f.votes} guilty votes — and it turns out they were the Jester, who wanted exactly this. They win.`
        : `The town voted to hang ${first(f.victim ?? 'someone')} with ${f.votes} guilty votes after hearing their defence.${f.victimRole ? ` They were ${f.victimRole}${f.wasFamily ? ' — the town got one of the Family' : ' — an innocent'}.` : ' Their true allegiance stays secret — do not hint at it.'}`
    case 'spared':
      return 'The vote failed: the town could not agree on anyone to hang today.'
    case 'epilogue':
      return f.winner === 'town'
        ? `The game is over. The town wins — every member of the Family (${(f.familyNames ?? []).map(first).join(', ')}) is gone. Survivors: ${(f.survivors ?? []).map(first).join(', ')}.`
        : f.winner === 'family'
          ? `The game is over. The Family (${(f.familyNames ?? []).map(first).join(', ')}) has taken the city; the town can no longer outvote them.`
          : f.winner === 'jester'
            ? 'The game is over. The Jester won by getting themselves hanged.'
            : 'The game was abandoned before the case was solved.'
    default:
      return ''
  }
}

/** The story's world and its morning paper; Bombay, 1956 unless a game says otherwise. */
export type World = { world: string; paper: string }
const BOMBAY: World = { world: ARCS.bombay.world, paper: ARCS.bombay.paper }
const system = (w: World) => `You narrate a party game of Mafia ${w.world} You only answer with JSON.`

/** Words for a moment, and the voice reading them. Falls back to the hand-written line at every step. */
export async function narrate(
  kind: NarrationKind,
  facts: NarrationFacts,
  fallback: string,
  headline: string | null,
  world: World = BOMBAY,
): Promise<{ text: string; headline: string | null; audio: string | null }> {
  let text = fallback
  let head = headline
  if (!STATIC.includes(kind) && azure.configured()) {
    const written = await within(
      WRITE_MS,
      azure.chatJson<{ story?: unknown; headline?: unknown }>(
        [
          { role: 'system', content: system(world) },
          {
            role: 'user',
            content: `${brief(kind, facts)}

Write what the narrator says aloud: 2 or 3 sentences, under 260 characters. The first sentence states plainly what happened (who died, or that nobody did; who was hanged) — the colour comes after, spoken English, no lists, no emojis, no stage directions. Use people's first names only. Never reveal anything not stated above.${kind === 'dawn' ? ` Also write a front-page headline for ${world.paper}, in the voice of the story’s time and place, that names the main fact: ALL CAPS, under 42 characters.` : ''}
Answer as JSON: {"story": "..."${kind === 'dawn' ? ', "headline": "..."' : ''}}`,
          },
        ],
        { temperature: 1, maxTokens: 220 },
      ),
    )
    const story = typeof written?.story === 'string' ? written.story.replace(/\s+/g, ' ').trim() : ''
    if (story && story.length <= 360) text = story
    const line = typeof written?.headline === 'string' ? written.headline.replace(/\s+/g, ' ').trim().toUpperCase() : ''
    if (kind === 'dawn' && line && line.length <= 48) head = line
  }
  const audio = await voice(text)
  return { text, headline: head, audio }
}
