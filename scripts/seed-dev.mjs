/**
 * Fills a LOCAL development server with a few people and spaces to look at.
 *
 *   node scripts/seed-dev.mjs          make the accounts and spaces
 *   node scripts/seed-dev.mjs --stay   …and keep three friends standing in one,
 *                                      over real sockets, until you press ctrl-c
 *
 * Everything goes through the ordinary API, so it exercises the same paths a
 * person does. It refuses to run against anything but this machine.
 */
import { io } from 'socket.io-client'

const API = process.env.SEED_API ?? 'http://localhost:4000'
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API)) {
  console.error('seed-dev only runs against a local server.')
  process.exit(1)
}

/* Throwaway accounts for a local database. Never real ones. */
const PASSWORD = 'coven-dev-only'
const PEOPLE = [
  { name: 'Juno', email: 'juno@coven.test' },
  { name: 'Mika', email: 'mika@coven.test', avatar: 'c1.2133051a203b0c40102031' },
  { name: 'Otis', email: 'otis@coven.test' },
  { name: 'Wren', email: 'wren@coven.test' },
]

async function call(path, { token, ...init } = {}) {
  const res = await fetch(`${API}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw Object.assign(new Error(body?.error ?? res.statusText), { status: res.status })
  return body
}

async function account(person) {
  const body = { email: person.email, password: PASSWORD, name: person.name }
  try {
    return await call('/auth/register', { method: 'POST', body: JSON.stringify(body) })
  } catch (error) {
    if (error.status !== 409) throw error
    return call('/auth/login', { method: 'POST', body: JSON.stringify(body) })
  }
}

const [juno, ...friends] = await Promise.all(PEOPLE.map(account))
for (const [i, person] of PEOPLE.entries()) {
  const token = [juno, ...friends][i].token
  if (person.avatar) await call('/auth/me', { token, method: 'PATCH', body: JSON.stringify({ avatar: person.avatar }) })
}
const mine = (await call('/rooms', { token: juno.token })).rooms

async function space(owner, name, type, visibility) {
  const existing = (await call('/rooms', { token: owner.token })).rooms.find((room) => room.name === name)
  return existing ?? (await call('/rooms', { token: owner.token, method: 'POST', body: JSON.stringify({ name, type, visibility }) })).room
}
const enter = (person, room) =>
  call('/rooms/join', { token: person.token, method: 'POST', body: JSON.stringify({ code: room.slug }) })

const den = await space(juno, 'The Midnight Table', 'friends', 'private')
for (const friend of friends) await enter(friend, den)
const club = await space(friends[0], 'Third Floor Study', 'study', 'private')
await enter(juno, club)
await enter(friends[1], club)
await space(friends[1], 'Sunday Paper Club', 'family', 'open')
await space(friends[2], 'Bad Film Society', 'friends', 'open')

console.log(`Seeded. Sign in as ${PEOPLE[0].email} with the password in this file. (${mine.length ? 'already had' : 'made'} spaces)`)

if (!process.argv.includes('--stay')) process.exit(0)

friends.forEach((friend, i) => {
  const socket = io(API, { auth: { token: friend.token } })
  const avatar = PEOPLE[i + 1].avatar
  socket.on('connect', () => socket.emit('room:join', { roomId: den.id, ...(avatar ? { characterId: avatar } : {}) }))
})
console.log('Mika, Otis and Wren are in The Midnight Table. ctrl-c to send them home.')
