/**
 * Coming back to a game after being taken out of it, and what the server
 * sends — and does not bother sending — to the people at the table.
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { Socket } from 'socket.io-client'

import { drawGame, type Draw } from '../src/games/draw.js'
import type { Ctx } from '../src/games/engine.js'
import { geoGame as geo, type GeoState } from '../src/games/geo.js'
import { knowMe } from '../src/games/knowme.js'
import { mafia, type Mafia } from '../src/games/mafia.js'
import { songQuiz } from '../src/games/songquiz.js'
import { trivia } from '../src/games/trivia.js'
import { truthDare } from '../src/games/truthdare.js'
import { wordle } from '../src/games/wordle.js'
import { enter, makeRoom, makeUser, sleep, startServer, type Harness, type User } from './harness.js'

const a = { id: 'a', name: 'Aditi' }
const r = { id: 'r', name: 'Rohan' }
const m = { id: 'm', name: 'Meera' }

type Timer = { ms: number; action: string; payload: Record<string, unknown> }
function table() {
  let timers: Timer[] = []
  const ctx: Ctx = {
    now: () => 1000,
    random: () => 0,
    schedule: (ms, action, payload = {}) => void timers.push({ ms, action, payload }),
    clearSchedule: () => void (timers = []),
  }
  return { ctx, timers: () => timers }
}
const ok = <S>(result: S | { error: string }): S => {
  if (typeof result === 'object' && result && 'error' in result) throw new Error((result as { error: string }).error)
  return result as S
}

describe('coming back to a game', () => {
  it('trivia: with your score and what is left of your power-ups, even when nobody new may join', () => {
    const { ctx } = table()
    const options = trivia.options({ lateJoin: false }) as Parameters<typeof trivia.start>[1]
    let s = trivia.start([a, r], options, ctx)
    s = { ...s, scores: { ...s.scores, r: 987 }, powers: { ...s.powers, r: ['time'] } }
    s = trivia.leave!(s, 'r', ctx)!
    s = trivia.join!(s, r, ctx)!
    assert.equal(s.scores.r, 987)
    assert.deepEqual(s.powers.r, ['time'])
    assert.equal(trivia.join!(s, m, ctx), null, 'somebody new still may not')
  })

  it('wordle, know me, truth or dare: carries on from where you were', () => {
    const { ctx } = table()
    let w = wordle.start([a, r], { rounds: 3, roundSeconds: 180 }, ctx)
    w = wordle.join!(wordle.leave!({ ...w, scores: { a: 0, r: 225 } }, 'r', ctx)!, r, ctx)!
    assert.equal(w.scores.r, 225)

    let k = knowMe.start([a, r, m], { perPerson: 3, answerSeconds: 30 }, ctx)
    k = knowMe.join!(knowMe.leave!({ ...k, scores: { a: 0, r: 300, m: 0 } }, 'r', ctx)!, r, ctx)!
    assert.equal(k.scores.r, 300)
    assert.equal(k.turns, 9, 'and everybody still gets the turns they were promised')

    let t = truthDare.start([a, r, m], { decks: ['classic'], recent: [], fresh: [] }, ctx)
    const tally = { truths: 2, dares: 1, chickens: 0 }
    t = truthDare.join!(truthDare.leave!({ ...t, tally: { ...t.tally, m: tally } }, 'm', ctx)!, m, ctx)!
    assert.deepEqual(t.tally.m, tally)
  })

  it('draw: goes last in the order, and nobody else loses a turn', () => {
    const { ctx } = table()
    let s: Draw = drawGame.start([a, r, m], { rounds: 2, drawSeconds: 60 }, ctx)
    s = ok(drawGame.act(s, a, 'pick', { index: 0 }, ctx)) as Draw
    s = drawGame.leave!({ ...s, scores: { a: 0, r: 120, m: 0 } }, 'r', ctx)!
    s = drawGame.join!(s, r, ctx)!
    assert.equal(s.scores.r, 120)
    const drawers = [s.players[s.drawer]!.id]
    while (s.phase !== 'over') {
      if (s.phase === 'choose') s = ok(drawGame.act(s, null, 'autopick', { turn: s.turn }, ctx)) as Draw
      if (s.phase === 'draw') s = ok(drawGame.act(s, null, 'timeup', { turn: s.turn }, ctx)) as Draw
      s = ok(drawGame.act(s, null, 'next', { turn: s.turn }, ctx)) as Draw
      if (s.phase === 'choose') drawers.push(s.players[s.drawer]!.id)
    }
    assert.deepEqual(drawers, ['a', 'm', 'r', 'a', 'm', 'r'])
  })

  it('draw: the one who was drawing does not go twice by coming straight back', () => {
    const { ctx } = table()
    for (const [who, place] of [[a, 0], [r, 1], [m, 2]] as const) {
      let s: Draw = drawGame.start([a, r, m], { rounds: 2, drawSeconds: 60 }, ctx)
      const drawers: string[] = []
      let left = false
      while (s.phase !== 'over') {
        if (s.phase === 'choose') {
          drawers.push(s.players[s.drawer]!.id)
          s = ok(drawGame.act(s, null, 'autopick', { turn: s.turn }, ctx)) as Draw
        }
        if (!left && s.turn === place) {
          left = true
          s = drawGame.join!(drawGame.leave!(s, who.id, ctx)!, who, ctx)!
        } else if (s.phase === 'draw') s = ok(drawGame.act(s, null, 'timeup', { turn: s.turn }, ctx)) as Draw
        s = ok(drawGame.act(s, null, 'next', { turn: s.turn }, ctx)) as Draw
      }
      for (const { id } of [a, r, m]) assert.equal(drawers.filter((one) => one === id).length, 2, `${who.name} left: ${drawers.join(' ')}`)
      assert.ok(drawers.every((one, i) => one !== drawers[i + 1]), drawers.join(' '))
    }
  })

  it('wordle: to the board you left, and no more tries than anybody else', () => {
    const { ctx } = table()
    let w = wordle.start([a, r], { rounds: 3, roundSeconds: 180 }, ctx)
    w = ok(wordle.act({ ...w, word: 'brave' }, r, 'guess', { word: 'crane' }, ctx))
    w = wordle.leave!(w, 'r', ctx)!
    assert.deepEqual(Object.keys((wordle.view(w, 'a') as { boards: object }).boards), ['a'], 'it is not shown while they are away')
    w = wordle.join!(w, r, ctx)!
    assert.deepEqual(w.boards.r!.guesses, ['crane'])
  })

  it('somewhere: a pin you had placed still counts, in the round it was placed in', () => {
    const { ctx } = table()
    const locations = [0, 1].map((n) => ({ seed: `s${n}`, pano: `p${n}`, lat: 10, lng: 20, heading: 0 }))
    const playing = {
      token: 't', options: { mode: 'classic' }, players: [a, r], host: 'a', locations, round: 0, attempt: 0,
      phase: 'playing', deadline: 90_000, ready: ['a', 'r'], eligible: ['a', 'r'], drafts: {}, locked: { r: { lat: 10, lng: 20 } },
      scores: { a: 0, r: 0 }, health: {}, history: [], nextReady: [], loadError: null, endedEarly: false,
    } as unknown as GeoState
    const away = geo.leave!(playing, 'r', ctx)!
    assert.deepEqual(geo.join!(away, r, ctx)!.eligible, ['a', 'r'])
    assert.deepEqual(geo.join!({ ...away, round: 1 }, r, ctx)!.eligible, ['a'], 'the next round started without them')
  })

  it('mafia: the AI gets up, and you have your own card, name and story back', () => {
    const { ctx } = table()
    const options = mafia.options({ bots: 4, story: false }) as Parameters<typeof mafia.start>[1]
    let s: Mafia = mafia.start([a, r], options, ctx)
    const before = s.players.find((p) => p.id === 'r')!
    s = mafia.leave!(s, 'r', ctx)!
    assert.notEqual(s.players.find((p) => p.id === 'r')!.bot, undefined)
    s = mafia.join!(s, r, ctx)!
    const mine = s.players.find((p) => p.id === 'r')!
    assert.deepEqual([mine.name, mine.role, mine.cover, mine.bot], ['Rohan', before.role, before.cover, undefined])
    assert.ok(!JSON.stringify(mafia.view(mafia.leave!(s, 'r', ctx)!, 'a')).includes('ownCover'))
    assert.equal(mafia.join!(s, r, ctx), null, 'and not twice')
    assert.equal(s.players.length, 6)
  })
})

it('draw: a guess with the word somewhere in it is not shown to everybody', () => {
  const { ctx } = table()
  let s: Draw = drawGame.start([a, r, m], { rounds: 1, drawSeconds: 60, customWords: ['pizza', 'ice cream', 'hat'] }, ctx)
  s = ok(drawGame.act(s, a, 'pick', { index: 0 }, ctx)) as Draw
  s = ok(drawGame.act(s, r, 'guess', { text: `Is it a ${s.word}?` }, ctx)) as Draw
  const feed = (who: string) => JSON.stringify((drawGame.view(s, who) as { feed: unknown[] }).feed)
  assert.ok(!feed('m').includes(s.word!))
  assert.match(feed('r'), /just the word/)
  s = { ...s, word: 'hat' }
  s = ok(drawGame.act(s, r, 'guess', { text: 'what is that' }, ctx)) as Draw
  assert.match(feed('m'), /what is that/, 'only as a word of its own')
})

it('guess the song: always looks again, however many have their sound blocked', () => {
  const { ctx, timers } = table()
  const song = (n: number) => ({ source: 'youtube' as const, ref: `v${n}`, title: `Song ${n}`, artist: `Artist ${n}`, artwork: null, duration: 200, category: 'global' as const })
  const pool = Array.from({ length: 12 }, (_, n) => song(n))
  let s = songQuiz.start([a, r], { ...(songQuiz.options({ rounds: 5 }) as object), pool, choices: pool.map((p) => ({ ...p, rank: 1 })) } as never, ctx)
  const at = { round: s.round, ref: s.items[s.round]!.media!.ref }
  const fire = () => {
    const [timer] = timers().splice(0, 1)
    s = ok(songQuiz.act(s, null, timer!.action, timer!.payload, ctx))
  }
  for (const who of [a, r]) s = ok(songQuiz.act(s, who, 'clip-blocked', at, ctx))
  fire()
  assert.equal(timers().length, 1, 'nobody is in yet: it will look again')
  s = ok(songQuiz.act(s, a, 'clip-ready', at, ctx))
  fire()
  assert.equal((s as unknown as { playbackLoading: boolean }).playbackLoading, false, 'one of them is in, and the other is not waited for')
})

describe('the table, over the wire', () => {
  let h: Harness
  let host: User
  let guest: User
  let room: { id: string }
  const sockets: Socket[] = []
  type Sent = { roomId: string; game: string | null; session?: string; seq: number; view: Record<string, unknown> }
  const states = new Map<Socket, Sent[]>()

  const join = async (user: User) => {
    const socket = await enter(h.base, user, room.id)
    sockets.push(socket)
    states.set(socket, [])
    socket.on('party:state', (state: Sent) => states.get(socket)!.push(state))
    return socket
  }
  const ask = (socket: Socket, event: string, body: unknown) => socket.timeout(5000).emitWithAck(event, body) as Promise<{ ok?: boolean; error?: string }>

  before(async () => {
    h = await startServer()
    host = await makeUser(h.base, 'Aditi')
    guest = await makeUser(h.base, 'Rohan')
    room = await makeRoom(h.base, host, guest)
  })
  after(async () => {
    for (const socket of sockets) socket.disconnect()
    await h.stop()
  })

  it('sends each person a state only when their own screen changes', async () => {
    const [one, two] = [await join(host), await join(guest)]
    for (const socket of [one, two]) socket.emit('party:open', { roomId: room.id })
    await sleep(200)
    assert.deepEqual(await ask(one, 'party:start', { roomId: room.id, game: 'knowme', options: {} }), { ok: true })
    await ask(two, 'party:act', { roomId: room.id, action: 'answer', payload: { option: 1 } })
    await sleep(100)
    const [ones, twos] = [states.get(one)!.length, states.get(two)!.length]
    await ask(two, 'party:act', { roomId: room.id, action: 'answer', payload: { option: 2 } })
    await sleep(100)
    assert.equal(states.get(two)!.length, twos + 1, 'they changed their answer, and see that')
    assert.equal(states.get(one)!.length, ones, 'nobody else can tell')

    one.emit('party:open', { roomId: room.id })
    await sleep(100)
    assert.equal(states.get(one)!.length, ones + 1, 'but opening it again always shows it')
  })

  it('takes nonsense for what it is', async () => {
    const socket = sockets[0]!
    for (const game of ['constructor', '__proto__', 'nothing', 7]) {
      assert.deepEqual(await ask(socket, 'party:start', { roomId: room.id, game }), { error: 'Unknown game' })
    }
    const act = await ask(socket, 'party:act', { roomId: room.id, action: 'answer', payload: { option: { toString: null } } })
    assert.deepEqual(act, { error: 'Pick one of the four' })
    socket.emit('game:open', { roomId: room.id }, 'not a function')
    await sleep(100)
    assert.doesNotMatch(h.log(), /failed/)
  })

  it('stops sending to a screen that was closed as soon as it was opened', async () => {
    const quick = await join(guest)
    quick.emit('party:open', { roomId: room.id })
    quick.emit('party:close', { roomId: room.id })
    await sleep(200)
    await ask(sockets[0]!, 'party:act', { roomId: room.id, action: 'end' })
    await sleep(100)
    assert.deepEqual(states.get(quick), [])
    assert.equal(states.get(sockets[1]!)!.at(-1)!.view.phase, 'over')
  })
})
