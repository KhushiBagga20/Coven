import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

import * as H from './harness.js'

type Reply = { ok: boolean; error?: string; later?: boolean; [key: string]: any }
let h: H.Harness
let khushi: H.User, ayush: H.User, stranger: H.User
let roomId: string, subjectId: string, boardId: string, pageId: string
let one: H.Client, two: H.Client

const ask = (socket: H.Client, event: string, body: object) => socket.timeout(4000).emitWithAck(event, body) as Promise<Reply>
const stroke = (id: string = randomUUID(), z = 1) => ({ id, z, kind: 'ink', data: { c: 'ink', w: 4, p: [10, 10, 0.5, 60, 40, 0.7] } })
const uploads = () => join(h.dbUrl.replace('file:', ''), '..', 'uploads', 'whiteboards')

before(async () => {
  h = await H.startServer()
  khushi = await H.makeUser(h.base, 'khushi')
  ayush = await H.makeUser(h.base, 'ayush')
  stranger = await H.makeUser(h.base, 'stranger')
  roomId = (await H.makeRoom(h.base, khushi, ayush)).id
  subjectId = (await H.api<{ subject: { id: string } }>(h.base, khushi, `/rooms/${roomId}/study/subjects`, { body: { name: 'Maths' } })).subject.id
  boardId = (await H.api<{ board: { id: string } }>(h.base, khushi, `/rooms/${roomId}/study/whiteboards`, { body: { subjectId, title: 'Triangles' } })).board.id
  one = await H.enter(h.base, khushi, roomId)
  two = await H.enter(h.base, ayush, roomId)
})
after(async () => {
  one?.disconnect()
  two?.disconnect()
  await h?.stop()
})

test('the server says it can, and a new board has a page', async () => {
  const caps = await H.api<{ whiteboards: boolean }>(h.base, khushi, `/rooms/${roomId}/study`)
  assert.equal(caps.whiteboards, true)
  const seen = H.next<{ here: { name: string }[] }>(two, 'whiteboard:here')
  const mine = await ask(one, 'whiteboard:open', { boardId })
  assert.equal(mine.ok, true)
  assert.equal(mine.board.pages.length, 1)
  pageId = mine.board.pages[0].id
  assert.deepEqual((await seen).here.map((p) => p.name), ['khushi'])
  assert.equal((await ask(two, 'whiteboard:open', { boardId })).ok, true)
})

test('what one draws the other sees, and it is still there afterwards', async () => {
  const item = stroke()
  const seen = H.next<{ items: unknown[] }>(two, 'whiteboard:put')
  assert.deepEqual(await ask(one, 'whiteboard:put', { boardId, pageId, items: [item] }), { ok: true })
  assert.deepEqual((await seen).items, [item])
  assert.deepEqual((await ask(two, 'whiteboard:page', { boardId, pageId })).items, [item])

  const moved = { ...item, data: { ...item.data, p: [20, 20, 0.5, 70, 50, 0.7] } }
  await ask(two, 'whiteboard:put', { boardId, pageId, items: [moved] })
  assert.deepEqual((await ask(one, 'whiteboard:page', { boardId, pageId })).items, [moved])

  const gone = H.next<{ ids: string[] }>(one, 'whiteboard:drop')
  await ask(two, 'whiteboard:drop', { boardId, pageId, ids: [item.id] })
  assert.deepEqual((await gone).ids, [item.id])
  assert.deepEqual((await ask(one, 'whiteboard:page', { boardId, pageId })).items, [])
})

test('both drawing at once loses nothing', async () => {
  const batch = Array.from({ length: 20 }, (_, i) => [one, two].map((who) => ask(who, 'whiteboard:put', { boardId, pageId, items: [stroke(undefined, i)] }))).flat()
  assert.ok((await Promise.all(batch)).every((reply) => reply.ok))
  assert.equal((await ask(one, 'whiteboard:page', { boardId, pageId })).items.length, 40)
})

test('a stroke on its way is passed on but not kept', async () => {
  const before = (await ask(one, 'whiteboard:page', { boardId, pageId })).items.length
  const seen = H.next<{ piece: { p: number[] } }>(two, 'whiteboard:live')
  one.emit('whiteboard:live', { boardId, pageId, piece: { id: randomUUID(), kind: 'ink', c: '#ff0000', w: 4, p: [1, 2, 0.5] } })
  assert.deepEqual((await seen).piece.p, [1, 2, 0.5])
  assert.equal((await ask(one, 'whiteboard:page', { boardId, pageId })).items.length, before)
})

test('pages: added after this one, given their own paper, taken out, never the last', async () => {
  const seen = H.next<{ pages: unknown[] }>(two, 'whiteboard:pages')
  const added = await ask(one, 'whiteboard:pages', { boardId, change: { do: 'add', after: pageId } })
  assert.equal(added.pages.length, 2)
  assert.equal(added.pages[1].id, added.added)
  assert.equal((await seen).pages.length, 2)
  const between = await ask(one, 'whiteboard:pages', { boardId, change: { do: 'add', after: pageId } })
  assert.deepEqual(between.pages.map((p: any) => p.id), [pageId, between.added, added.added])
  const lined = await ask(one, 'whiteboard:pages', { boardId, change: { do: 'paper', pageId: added.added, paper: 'grid' } })
  assert.equal(lined.pages[2].paper, 'grid')
  await ask(one, 'whiteboard:pages', { boardId, change: { do: 'remove', pageId: added.added } })
  await ask(one, 'whiteboard:pages', { boardId, change: { do: 'remove', pageId: between.added } })
  const last = await ask(one, 'whiteboard:pages', { boardId, change: { do: 'remove', pageId } })
  assert.equal(last.ok, false)
  assert.match((await ask(one, 'whiteboard:put', { boardId, pageId: added.added, items: [stroke()] })).error!, /taken out/)
})

test('one person can lead, and only they move the others', async () => {
  const people = H.next<{ leader: string; people: { key: string; userId: string }[] }>(two, 'whiteboard:people')
  one.emit('whiteboard:lead', { boardId, on: true })
  const led = await people
  assert.equal(led.people.find((p) => p.key === led.leader)?.userId, khushi.id)
  const view = { x: 0, y: 0, w: 800, h: 600 }
  const seen = H.next<{ view: unknown }>(two, 'whiteboard:view')
  const quiet = H.silence(one, 'whiteboard:view')
  one.emit('whiteboard:view', { boardId, pageId, view })
  two.emit('whiteboard:view', { boardId, pageId, view })
  assert.deepEqual((await seen).view, view)
  assert.equal(await quiet, true)
})

test('closed while it was still opening, nobody is left sitting at it', async () => {
  const third = await H.enter(h.base, ayush, roomId)
  third.emit('whiteboard:open', { boardId })
  third.emit('whiteboard:close', { boardId })
  await H.sleep(200)
  const people = H.next<{ people: unknown[] }>(one, 'whiteboard:people')
  one.emit('whiteboard:lead', { boardId, on: false })
  assert.equal((await people).people.length, 2)
  third.disconnect()
})

test('nonsense is refused', async () => {
  for (const item of [
    { ...stroke(), data: { c: 'red;url(x)', w: 4, p: [1, 1, 1] } },
    { ...stroke(), data: { c: 'ink', w: 4, p: [1, 1] } },
    { ...stroke(), id: '../../x' },
    { ...stroke(), kind: 'picture', data: { x: 0, y: 0, w: 1, h: 1, file: '../../../etc/passwd' } },
  ]) {
    const reply = await ask(one, 'whiteboard:put', { boardId, pageId, items: [item] })
    assert.equal(reply.ok, false)
    assert.ok(reply.error)
  }
})

test('nobody from outside gets in, by the board or by an item’s id', async () => {
  const elsewhere = (await H.makeRoom(h.base, stranger)).id
  const out = await H.enter(h.base, stranger, elsewhere)
  try {
    assert.equal((await ask(out, 'whiteboard:open', { boardId })).ok, false)
    assert.equal((await ask(out, 'whiteboard:page', { boardId, pageId })).ok, false)
    assert.equal((await ask(out, 'whiteboard:delete', { boardId })).ok, false)
    await assert.rejects(H.api(h.base, stranger, `/rooms/${roomId}/study/whiteboards?subjectId=${subjectId}`))
    await assert.rejects(H.api(h.base, stranger, `/rooms/${elsewhere}/study/whiteboards?subjectId=${subjectId}`))

    const theirs = (await H.api<{ subject: { id: string } }>(h.base, stranger, `/rooms/${elsewhere}/study/subjects`, { body: { name: 'Theirs' } })).subject.id
    const other = (await H.api<{ board: { id: string } }>(h.base, stranger, `/rooms/${elsewhere}/study/whiteboards`, { body: { subjectId: theirs, title: 'Mine' } })).board.id
    const opened = await ask(out, 'whiteboard:open', { boardId: other })
    const known = (await ask(one, 'whiteboard:page', { boardId, pageId })).items[0]
    const stolen = await ask(out, 'whiteboard:put', { boardId: other, pageId: opened.board.pages[0].id, items: [stroke(known.id)] })
    assert.equal(stolen.ok, false)
    assert.deepEqual((await ask(one, 'whiteboard:page', { boardId, pageId })).items.find((i: any) => i.id === known.id), known)
  } finally {
    out.disconnect()
  }
})

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const send = (who: H.User, body: Buffer, type = 'image/png') =>
  fetch(`${h.base}/api/rooms/${roomId}/study/whiteboards/${boardId}/pictures`, { method: 'POST', headers: { Authorization: `Bearer ${who.token}`, 'Content-Type': type }, body: new Uint8Array(body) })

test('pictures: only real ones, only for people in the room', async () => {
  const saved = await send(khushi, PNG)
  assert.equal(saved.status, 201)
  const { file } = (await saved.json()) as { file: string }
  const at = `${h.base}/api/rooms/${roomId}/study/whiteboards/${boardId}/pictures/${file}`
  const got = await fetch(at, { headers: { Authorization: `Bearer ${ayush.token}` } })
  assert.equal(got.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), PNG)
  assert.equal((await fetch(at, { headers: { Authorization: `Bearer ${stranger.token}` } })).ok, false)
  assert.equal((await fetch(at)).status, 401)
  assert.equal((await fetch(`${h.base}/uploads/whiteboards/${boardId}/${file}`)).status, 404)
  assert.equal((await send(khushi, Buffer.from('<script>'))).status, 400)
  assert.equal((await send(stranger, PNG)).ok, false)
  assert.equal(readdirSync(join(uploads(), boardId)).length, 1)
})

test('the shelf shows the cover and who is there', async () => {
  const { boards } = await H.api<{ boards: any[] }>(h.base, ayush, `/rooms/${roomId}/study/whiteboards?subjectId=${subjectId}`)
  assert.equal(boards.length, 1)
  assert.equal(boards[0].cover.items.length, 40)
  assert.deepEqual(boards[0].here.map((p: any) => p.name).sort(), ['ayush', 'khushi'])
})

test('it is all there after a restart', async () => {
  one.disconnect()
  two.disconnect()
  await h.restart()
  one = await H.enter(h.base, khushi, roomId)
  two = await H.enter(h.base, ayush, roomId)
  /* Written without opening it first: what a page saved up while it was offline. */
  assert.equal((await ask(one, 'whiteboard:put', { boardId, pageId, items: [stroke()] })).ok, true)
  assert.equal((await ask(two, 'whiteboard:page', { boardId, pageId })).items.length, 41)
})

test('deleting it tells whoever is on it, and takes its pictures too', async () => {
  await ask(two, 'whiteboard:open', { boardId })
  const gone = H.next<{ boardId: string }>(two, 'whiteboard:gone')
  assert.equal((await ask(one, 'whiteboard:delete', { boardId })).ok, true)
  assert.equal((await gone).boardId, boardId)
  assert.equal(existsSync(join(uploads(), boardId)), false)
  assert.equal((await ask(two, 'whiteboard:put', { boardId, pageId, items: [stroke()] })).ok, false)
  assert.equal(h.log().includes('failed'), false, h.log())
})
