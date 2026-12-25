/**
 * How fast a song goes, and where its beats fall.
 *
 * YouTube's sound can't be listened to from a page, but the tempo of the song
 * can still be known: Apple publishes half a minute of nearly every song, and
 * that much is plenty to count. Where the beats land it can't tell us, and a
 * guess that's wrong looks worse than no beat at all, so that's left to
 * anybody tapping along.
 */

/** Beats a minute from a stretch of sound, or null if it hasn't got a steady one. */
export function tempoOf(sound: ArrayLike<number>, rate: number): number | null {
  const hop = Math.round(rate / 100)
  const fps = rate / hop
  const count = Math.floor(sound.length / hop)
  if (count < fps * 8) return null

  /* How much louder it just got, low end and the rest apart, so a kick isn't lost under a voice. */
  const rise = new Float64Array(count)
  const keep = Math.exp((-2 * Math.PI * 160) / rate)
  let [low, lowBefore, highBefore] = [0, 0, 0]
  for (let i = 0; i < count; i += 1) {
    let [lows, highs] = [0, 0]
    for (let j = i * hop; j < (i + 1) * hop; j += 1) {
      low = low * keep + sound[j]! * (1 - keep)
      lows += low * low
      highs += (sound[j]! - low) ** 2
    }
    const [a, b] = [Math.log1p((lows / hop) * 4000), Math.log1p((highs / hop) * 4000)]
    if (i) rise[i] = Math.max(0, a - lowBefore) + 0.7 * Math.max(0, b - highBefore)
    ;[lowBefore, highBefore] = [a, b]
  }
  /* Against its own surroundings, so a loud chorus doesn't outvote the verse. */
  const reach = Math.round(fps / 2)
  const flat = rise.map((value, i) => {
    let [sum, n] = [0, 0]
    for (let j = Math.max(0, i - reach); j <= Math.min(count - 1, i + reach); j += 1) { sum += rise[j]!; n += 1 }
    return value - sum / n
  })

  const likeness = (lag: number) => {
    const [whole, part] = [Math.floor(lag), lag % 1]
    let sum = 0
    for (let i = 0; i + whole + 1 < count; i += 1) sum += flat[i]! * (flat[i + whole]! * (1 - part) + flat[i + whole + 1]! * part)
    return sum / (count - whole)
  }
  const self = likeness(0)
  if (!(self > 0)) return null
  let best = { bpm: 0, score: 0 }
  for (let bpm = 64; bpm <= 184; bpm += 0.5) {
    const lag = (fps * 60) / bpm
    /* A foot taps somewhere near 115; far from it is more likely half or double. */
    const usual = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.55) ** 2)
    const score = ((likeness(lag) + likeness(lag * 2) + likeness(lag * 4)) / 3 / self) * usual
    if (score > best.score) best = { bpm, score }
  }
  if (best.score < 0.03) return null

  /* Then finely, by how well the whole stretch lines up with it. */
  const agrees = (bpm: number) => [1, 2, 4].reduce((sum, times) => {
    const turn = (2 * Math.PI * bpm * times) / 60 / fps
    let [x, y] = [0, 0]
    for (let i = 0; i < count; i += 1) { x += flat[i]! * Math.cos(turn * i); y += flat[i]! * Math.sin(turn * i) }
    return sum + Math.hypot(x, y)
  }, 0)
  let fine = { bpm: best.bpm, score: 0 }
  for (let bpm = best.bpm - 1.2; bpm <= best.bpm + 1.2; bpm += 0.02) {
    const score = agrees(bpm)
    if (score > fine.score) fine = { bpm, score }
  }
  /* Songs made on a computer are set to a whole number, and over five minutes the difference adds up. */
  const whole = Math.round(fine.bpm)
  return Math.abs(fine.bpm - whole) < 0.09 ? whole : Math.round(fine.bpm * 100) / 100
}

/** Long enough to be the whole song: a speed that can be trusted from one end to the other. */
export const ALWAYS = 1e6

/**
 * A song's beat. `on` is a moment a beat falls on, and `good` is how many
 * seconds either side of it the speed can be trusted for. People playing
 * together speed up and slow down, and a tapped speed is only ever close, so
 * those are let go of before they'd be seen to slip.
 */
export type Beat = { bpm: number | null; good: number; on: number | null; taps: number[] }
export const NO_BEAT: Beat = { bpm: null, good: 0, on: null, taps: [] }

/** Somebody tapped along at `at` seconds into the song. */
export function tapped(beat: Beat, at: number): Beat {
  const last = beat.taps.at(-1)
  /* Taps in a row are one go at it. */
  const taps = last !== undefined && at > last && at - last < 2 ? [...beat.taps, at].slice(-24) : [at]
  const sure = beat.good >= ALWAYS
  let { bpm, good } = beat

  if (!sure && taps.length >= (bpm ? 8 : 4)) {
    /* The speed that fits all of them best, not just the ends. */
    const gaps = taps.slice(1).map((tap, i) => tap - taps[i]!).sort((a, b) => a - b)
    const typical = gaps[gaps.length >> 1]!
    const counts = taps.map((tap) => Math.round((tap - taps[0]!) / typical))
    const middle = [counts, taps].map((all) => all.reduce((sum, one) => sum + one, 0) / all.length)
    const [over, under] = counts.reduce(([x, y], count, i) => [x + (count - middle[0]!) * (taps[i]! - middle[1]!), y + (count - middle[0]!) ** 2], [0, 0])
    bpm = Math.min(200, Math.max(50, (60 * under) / over))
    good = 3 * (at - taps[0]!)
  } else if (!sure && bpm && taps.length === 1 && beat.on !== null) {
    /* The same beat seen from further off trues up a speed that was only close. One we're sure of is
       never touched: a finger is a twentieth of a second out, and that's enough to send it adrift. */
    const away = Math.abs(at - beat.on)
    const beats = Math.round((away * bpm) / 60)
    if (away > 3 && away < good * 2) {
      bpm = (60 * beats) / away
      good = 3 * away
    }
  }
  if (!bpm) return { ...beat, taps }
  const length = 60 / bpm
  /* The middle of them all, since no one tap is ever dead on. */
  const off = taps.map((tap) => { const from = (tap - at) / length; return (from - Math.round(from)) * length })
  return { bpm, good, on: at + off.reduce((sum, one) => sum + one, 0) / off.length, taps }
}

/** "My Only Vice [From GTAVI: Original Score]" is a title and a note about it. */
export function titleParts(title: string) {
  const found = /^(.*\S)\s*[[(]([^\])]+)[\])]\s*$/.exec(title)
  if (!found) return { name: title, note: null }
  /* What kind of upload it is says nothing about the song. */
  const note = /\b(official|lyrics?|audio|video|visuali[sz]er|hd|4k)\b/i.test(found[2]!) ? null : found[2]!.trim()
  return { name: found[1]!, note }
}

const plain = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Not the speed the record was made at. */
const ALTERED = /\b(slowed|sped|speed|nightcore|live|remix|mix|cover|mashup|acoustic|edit)\b/i

/** Find the song's sample and count it. Null when there isn't one, or it isn't this song. */
export async function findTempo(title: string, artist: string | null, duration: number | null): Promise<Pick<Beat, 'bpm' | 'good'> | null> {
  const { name } = titleParts(title)
  const query = new URLSearchParams({ entity: 'song', limit: '6', term: `${artist ?? ''} ${name}`.trim() })
  const answer = await fetch(`https://itunes.apple.com/search?${query}`)
  if (!answer.ok) throw new Error('No answer')
  const { results } = (await answer.json()) as { results: { trackName?: string; artistName?: string; previewUrl?: string; trackTimeMillis?: number }[] }
  const wanted = plain(name)
  const by = plain(artist ?? '').split(' ').filter((word) => word.length > 2)
  const same = results.filter((one) => {
    const [found, who] = [plain(titleParts(one.trackName ?? '').name), plain(one.artistName ?? '')]
    if (ALTERED.test(title) !== ALTERED.test(one.trackName ?? '')) return false
    return one.previewUrl && found && (wanted === found || wanted.includes(found) || found.includes(wanted)) && (!by.length || by.some((word) => who.includes(word) || wanted.includes(who)))
  })
  /* The same recording if we can tell: a remix is another speed. */
  const off = (one: { trackTimeMillis?: number }) => Math.abs((one.trackTimeMillis ?? 0) / 1000 - (duration ?? 0))
  const pick = duration ? [...same].sort((a, b) => off(a) - off(b))[0] : same[0]
  if (!pick?.previewUrl) return null
  const sample = await (await fetch(pick.previewUrl)).arrayBuffer()
  const sound = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(sample)
  const heard = sound.getChannelData(0)
  const bpm = tempoOf(heard, sound.sampleRate)
  if (!bpm) return null
  /* Asked twice, of each half: if they don't agree, it's people playing, and it wanders. */
  const half = heard.length >> 1
  const steady = [heard.subarray(0, half), heard.subarray(half)].every((part) => Math.abs((tempoOf(part, sound.sampleRate) ?? 0) / bpm - 1) < 0.0025)
  return { bpm, good: steady ? ALWAYS : 40 }
}
