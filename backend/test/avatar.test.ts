/**
 * A character is saved to the account, comes back on the next sign-in check,
 * and is what everybody else in the space is told — even while its owner is away.
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { api, makeRoom, makeUser, startServer, type Harness, type User } from './harness.js'

type Member = { id: string; avatar: string | null }

describe('characters', () => {
  let h: Harness
  let one: User
  let two: User

  before(async () => {
    h = await startServer()
    one = await makeUser(h.base, 'Aditi')
    two = await makeUser(h.base, 'Rohan')
  })
  after(async () => {
    await h?.stop()
  })

  it('starts with none, saves one, and returns it', async () => {
    const before = await api<{ user: Member }>(h.base, one, '/auth/me')
    assert.equal(before.user.avatar, null)
    await api(h.base, one, '/auth/me', { method: 'PATCH', body: { avatar: 'c1.2133051a203b' } })
    const after = await api<{ user: Member }>(h.base, one, '/auth/me')
    assert.equal(after.user.avatar, 'c1.2133051a203b')
  })

  it('is part of what other members see', async () => {
    const room = (await makeRoom(h.base, one, two)) as { id: string }
    const { room: seen } = await api<{ room: { members: Member[] } }>(h.base, two, `/rooms/${room.id}`)
    assert.equal(seen.members.find((m) => m.avatar)?.avatar, 'c1.2133051a203b')
  })

  it('refuses anything that is not a character code, or any other field', async () => {
    await assert.rejects(api(h.base, one, '/auth/me', { method: 'PATCH', body: { avatar: '<script>' } }))
    await assert.rejects(api(h.base, one, '/auth/me', { method: 'PATCH', body: { avatar: 'c1.aaaa', email: 'x@y.z' } }))
  })
})
