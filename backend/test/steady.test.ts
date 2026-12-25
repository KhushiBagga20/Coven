import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

import type { Socket } from 'socket.io'
import { io } from 'socket.io-client'

import { contain } from '../src/utils/contain.js'
import { jsonIndex } from '../src/utils/jsonIndex.js'
import { lane } from '../src/utils/lane.js'
import { atMostEvery, tokenBucket } from '../src/utils/limiter.js'
import { mergeOrder } from '../src/utils/order.js'
import { remember } from '../src/utils/remember.js'
import { tidy } from '../src/utils/text.js'
import { api, enter, makeRoom, makeUser, next, sleep, startServer, type Harness, type User } from './harness.js'

/* The small pieces everything else leans on to stay up and stay in order. */

describe('a list kept in a file', () => {
  let dir: string
  before(async () => void (dir = await mkdtemp(path.join(tmpdir(), 'coven-index-'))))
  after(() => rm(dir, { recursive: true, force: true }))

  it('keeps every change when many are made at once', async () => {
    const index = jsonIndex<number>(() => path.join(dir, 'many.json'))
    await Promise.all(Array.from({ length: 40 }, (_, i) => index.change((all) => void (all[`k${i}`] = i))))
    assert.equal(Object.keys(await index.read()).length, 40)
  })

  it('notices when something else has written to the file', async () => {
    const file = path.join(dir, 'outside.json')
    const index = jsonIndex<number>(() => file)
    await index.change((all) => void (all.mine = 1))
    assert.deepEqual(await index.read(), { mine: 1 })
    await writeFile(file, JSON.stringify({ mine: 1, theirs: 2 }))
    assert.deepEqual(await index.read(), { mine: 1, theirs: 2 })
  })

  it('sets a damaged file aside instead of writing over it', async () => {
    const file = path.join(dir, 'damaged.json')
    await writeFile(file, '{"a film.mp4": {"url"')
    const index = jsonIndex<number>(() => file)
    assert.deepEqual(await index.read(), {})
    await index.change((all) => void (all.fresh = 1))
    const kept = (await readdir(dir)).find((name) => name.startsWith('damaged.json.damaged-'))
    assert.equal(await readFile(path.join(dir, kept!), 'utf8'), '{"a film.mp4": {"url"')
  })
})

describe('sharing work out', () => {
  it('does only so many things at once, in the order they were asked for', async () => {
    const inTurn = lane({ width: 2 })
    let running = 0
    let most = 0
    const order: number[] = []
    await Promise.all(Array.from({ length: 8 }, (_, i) => inTurn(async () => {
      order.push(i)
      most = Math.max(most, ++running)
      await sleep(5)
      running -= 1
    })))
    assert.equal(most, 2)
    assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('gives its place back when a job fails, and turns people away once the queue is full', async () => {
    const inTurn = lane({ width: 1, waiting: 1, full: () => new Error('busy') })
    const failing = inTurn(async () => { await sleep(5); throw new Error('broke') })
    const waiting = inTurn(async () => 'done')
    await assert.rejects(inTurn(async () => 'never'), /busy/)
    await assert.rejects(failing, /broke/)
    assert.equal(await waiting, 'done')
    assert.equal(await inTurn(async () => 'free again'), 'free again')
  })

  it('asks once for everybody, but never remembers a failure', async () => {
    let asked = 0
    const once = remember<string>(1_000, 10)
    const ask = async () => { asked += 1; await sleep(5); return 'answer' }
    assert.deepEqual(await Promise.all([once('a', ask), once('a', ask), once('a', ask)]), ['answer', 'answer', 'answer'])
    assert.equal(asked, 1)

    await assert.rejects(once('b', async () => { throw new Error('down') }), /down/)
    assert.equal(await once('b', ask), 'answer')
  })

  it('tells people the last of a run of changes, not only the first', async () => {
    let value = 0
    const told: number[] = []
    const soon = atMostEvery(30)
    for (value = 1; value <= 5; value++) soon('room', () => told.push(value))
    value = 5
    await sleep(60)
    assert.deepEqual(told, [1, 5])
  })

  it('lets a quick burst through and stops a flood', () => {
    const allow = tokenBucket(5, 60_000)
    assert.equal(Array.from({ length: 50 }, allow).filter(Boolean).length, 5)
  })

  it('never loses something from a list while putting it in order', () => {
    assert.deepEqual(mergeOrder(['a', 'b', 'c'], ['c', 'a']), ['c', 'a', 'b'])
    assert.deepEqual(mergeOrder(['a', 'b'], ['b', 'b', 'not-ours', 'a']), ['b', 'a'])
  })

  it('never leaves half an emoji on the end of a name', () => {
    assert.equal(tidy('ab😀', 3).isWellFormed(), true)
    assert.equal(tidy('ab😀', 4), 'ab😀')
  })
})

describe('one failed event', () => {
  it('is answered, and goes no further', async () => {
    const socket = new EventEmitter() as unknown as Socket
    contain(socket)
    socket.on('works', (_body: unknown, ack: (reply: unknown) => void) => ack({ ok: true }))
    socket.on('breaks', async () => { throw new Error('expected by this test') })

    const reply = (event: string) => new Promise((resolve) => (socket as unknown as EventEmitter).emit(event, {}, resolve))
    const { error } = console
    console.error = () => undefined
    try {
      assert.deepEqual(await reply('breaks'), { ok: false, error: 'Something went wrong. Try that again.' })
    } finally {
      console.error = error
    }
    assert.deepEqual(await reply('works'), { ok: true })
  })
})

/* The same promises, kept by a real server. */

describe('a running server', () => {
  let h: Harness
  let owner: User
  let friend: User
  let roomId: string

  before(async () => {
    h = await startServer({ CLIENT_ORIGIN: 'https://coven.example' })
    owner = await makeUser(h.base, 'Aditi')
    friend = await makeUser(h.base, 'Rohan')
    roomId = (await makeRoom(h.base, owner, friend)).id
  })
  after(() => h.stop())

  it('survives events of every wrong shape', async () => {
    const socket = await enter(h.base, owner, roomId)
    const wrong = [undefined, null, 7, 'text', [], { roomId: {} }, { roomId: 'x'.repeat(5000) }, { roomId, body: { length: 1 } }]
    const events = ['chat:send', 'chat:history', 'watch:open', 'watch:control', 'watch:load', 'music:open', 'music:control', 'music:load', 'call:join', 'call:signal', 'party:open', 'party:start', 'party:act', 'pet:get', 'study:open', 'presence:watch', 'room:join']
    for (const event of events) for (const body of wrong) socket.emit(event, body)
    await sleep(300)
    assert.equal((await fetch(`${h.base}/api/health`)).status, 200)
    socket.disconnect()
  })

  it('still counts somebody as here when they close one of two tabs', async () => {
    const watcher = await enter(h.base, friend, roomId)
    const first = await enter(h.base, owner, roomId)
    const second = await enter(h.base, owner, roomId)
    let gone = false
    watcher.on('presence:update', (update: { present: { userId: string }[] }) => {
      if (!update.present.some((p) => p.userId === owner.id)) gone = true
    })
    first.disconnect()
    await sleep(250)
    assert.equal(gone, false)

    const left = next<{ present: { userId: string }[] }>(watcher, 'presence:update')
    second.disconnect()
    assert.equal((await left).present.some((p) => p.userId === owner.id), false)
    watcher.disconnect()
  })

  it('keeps following a film with the room list open as well', async () => {
    const socket = await enter(h.base, owner, roomId)
    socket.emit('watch:open', { roomId })
    await next(socket, 'watch:state')
    socket.emit('presence:watch', { roomIds: [roomId] })
    await next(socket, 'presence:update')
    socket.emit('presence:watch', { roomIds: [] })
    await sleep(100)

    const { item } = await api<{ item: { id: string } }>(h.base, owner, `/rooms/${roomId}/watch/queue`, {
      body: { source: 'youtube', ref: 'dQw4w9WgXcQ', title: 'A film', duration: 100, thumbnail: null },
    })
    const told = next<{ item: { id: string } | null }>(socket, 'watch:state')
    socket.emit('watch:load', { roomId, itemId: item.id })
    assert.equal((await told).item?.id, item.id)
    socket.disconnect()
  })

  it('moves on when a song or film ended while everybody was cut off', async () => {
    const socket = await enter(h.base, owner, roomId)
    for (const kind of ['music', 'watch'] as const) {
      /* One of a known length, and one whose length nobody ever found out. */
      for (const duration of [1, null]) {
        await api(h.base, owner, `/rooms/${roomId}/${kind}/queue`, { method: 'DELETE' })
        const add = (title: string) => api<{ item: { id: string } }>(h.base, owner, `/rooms/${roomId}/${kind}/queue`, {
          body: { source: 'youtube', ref: 'dQw4w9WgXcQ', title, duration, thumbnail: null },
        })
        const first = (await add('one')).item
        const second = (await add('two')).item
        type State = { seq: number; playing: boolean; item?: { id: string } | null; track?: { id: string } | null }
        let state: State | null = null
        const hear = (next: State) => void (state = next)
        const onNow = () => (state?.item ?? state?.track)?.id
        const open = () => void socket.emit(`${kind}:open`, { roomId })
        socket.on(`${kind}:state`, hear)
        socket.on('connect', open)
        open()
        await sleep(100)
        socket.emit(`${kind}:load`, { roomId, itemId: first.id, trackId: first.id })
        await sleep(150)
        assert.equal(onNow(), first.id)

        const { seq } = state! as State
        socket.io.reconnection(false)
        socket.io.engine.close()
        await sleep(1_050)
        /* Said once, with nobody to hear it: sent the moment the line is back, before the page reopens. */
        socket.emit(`${kind}:ended`, { roomId, seq })
        socket.connect()
        await sleep(300)
        assert.equal(onNow(), second.id, `${kind}, length ${duration}`)
        assert.equal(state!.playing, true)

        socket.off(`${kind}:state`, hear)
        socket.off('connect', open)
        socket.emit(`${kind}:close`, { roomId })
        socket.emit('room:join', { roomId })
      }
    }
    socket.disconnect()
  })

  it('does not accept the cookie from somebody else’s page', async () => {
    const connect = (origin: string) => new Promise<string>((resolve) => {
      const socket = io(h.base, {
        transports: ['websocket'], forceNew: true, reconnection: false,
        extraHeaders: { Cookie: `syncroom_session=${owner.token}`, Origin: origin },
      })
      socket.once('connect', () => { resolve('in'); socket.disconnect() })
      socket.once('connect_error', () => { resolve('refused'); socket.disconnect() })
    })
    assert.equal(await connect('https://coven.example'), 'in')
    assert.equal(await connect('https://elsewhere.example'), 'refused')
  })

  it('answers bad requests as bad requests', async () => {
    const post = (body: string) => fetch(`${h.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
    assert.equal((await post('{"email":')).status, 400)
    assert.equal((await post(JSON.stringify({ email: 'x'.repeat(200_000) }))).status, 413)
  })
})
