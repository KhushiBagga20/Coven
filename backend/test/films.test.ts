import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

import { api, enter, makeRoom, makeUser, sleep, startServer, type Harness, type User } from './harness.js'

/* Films, all the way from somebody's laptop to something a room can stream. */

const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' })
const canMake = encoders.status === 0 && encoders.stdout.includes('libx264')

type Film = { file: string; title: string; hls: string | null; duration: number | null }

describe('uploading a film', { skip: !canMake }, () => {
  let h: Harness
  let dir: string
  let owner: User
  let stranger: User
  let roomId: string

  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'coven-films-'))
    h = await startServer()
    owner = await makeUser(h.base, 'Aditi')
    stranger = await makeUser(h.base, 'Rohan')
    roomId = (await makeRoom(h.base, owner)).id
  })
  after(async () => {
    await h.stop()
    await rm(dir, { recursive: true, force: true })
  })

  const make = (name: string, seconds: number, ...sound: string[]) => {
    const made = spawnSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24', ...sound,
      '-t', String(seconds), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path.join(dir, name),
    ], { encoding: 'utf8' })
    assert.equal(made.status, 0, made.stderr)
  }
  const send = async (name: string) => {
    const form = new FormData()
    form.append('video', new File([new Uint8Array(await readFile(path.join(dir, name)))], name, { type: 'video/mp4' }))
    const res = await fetch(`${h.base}/api/rooms/${roomId}/watch/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${owner.token}` },
      body: form,
    })
    assert.equal(res.status, 201)
  }
  const library = async () => (await api<{ items: Film[] }>(h.base, owner, `/rooms/${roomId}/watch/library`)).items
  const packaged = async (title: string) => {
    for (let i = 0; i < 100; i++) {
      const film = (await library()).find((one) => one.title === title)
      if (film?.hls) return film
      await sleep(200)
    }
    throw new Error(`${title} was never packaged: ${h.log()}`)
  }

  it('keeps its own name, and is packaged even with no sound on it', async () => {
    make('Our wedding 😀.mp4', 2)
    await send('Our wedding 😀.mp4')
    const film = await packaged('Our wedding 😀')
    assert.equal(film.duration, 2)
    const playlist = await fetch(h.base + film.hls)
    assert.equal(playlist.status, 200)
    assert.match(await playlist.text(), /#EXTM3U/)
  })

  it('is picked up again when the server restarts half way through packaging', async () => {
    make('Long one.mp4', 90, '-f', 'lavfi', '-i', 'sine=frequency=440', '-c:a', 'aac')
    await send('Long one.mp4')
    await h.restart()
    const film = await packaged('Long one')
    assert.equal(film.duration, 90)
  })

  it('cannot be deleted from under somebody else, but can with only you looking at it', async () => {
    const friend = await makeUser(h.base, 'Meera')
    const shared = (await makeRoom(h.base, owner, friend)).id
    const film = (await library()).find((one) => one.title === 'Long one')!
    const { item } = await api<{ item: { id: string } }>(h.base, owner, `/rooms/${shared}/watch/queue`, {
      body: { source: 'file', ref: `/uploads/${film.file}`, title: film.title },
    })
    const remove = () => fetch(`${h.base}/api/rooms/${roomId}/watch/library/${encodeURIComponent(film.file)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${owner.token}` },
    })
    const mine = await enter(h.base, owner, shared)
    const theirs = await enter(h.base, friend, shared)
    let onNow: unknown = 'nothing heard'
    mine.on('watch:state', (state: { item: unknown }) => (onNow = state.item))
    for (const socket of [mine, theirs]) socket.emit('watch:open', { roomId: shared })
    await sleep(150)
    mine.emit('watch:load', { roomId: shared, itemId: item.id })
    await sleep(150)
    assert.equal((await remove()).status, 409)

    theirs.emit('watch:close', { roomId: shared })
    await sleep(100)
    assert.equal((await remove()).status, 200)
    await sleep(50)
    assert.equal(onNow, null, 'and it is off the screen')
    mine.disconnect()
    theirs.disconnect()
  })

  it('can only be deleted by the people it belongs to', async () => {
    const theirs = (await makeRoom(h.base, stranger)).id
    const film = (await library()).find((one) => one.title === 'Our wedding 😀')!
    const remove = (user: User, room: string) =>
      fetch(`${h.base}/api/rooms/${room}/watch/library/${encodeURIComponent(film.file)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` },
      })
    assert.equal((await remove(stranger, theirs)).status, 403)
    assert.equal((await remove(owner, roomId)).status, 200)
    assert.equal((await fetch(h.base + film.hls)).status, 404)
  })
})
