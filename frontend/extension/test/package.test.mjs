import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inflateRawSync } from 'node:zlib'
import { buildZip } from '../scripts/package.mjs'

// Inspect the central directory, which contains the authoritative entry names.
function entryNames(zip) {
  const names = []
  for (let offset = 0; offset <= zip.length - 22; offset++) {
    if (zip.readUInt32LE(offset) !== 0x06054b50) continue
    const count = zip.readUInt16LE(offset + 10)
    let cursor = zip.readUInt32LE(offset + 16)
    for (let index = 0; index < count; index++) {
      assert.equal(zip.readUInt32LE(cursor), 0x02014b50)
      const nameLength = zip.readUInt16LE(cursor + 28)
      const extraLength = zip.readUInt16LE(cursor + 30)
      const commentLength = zip.readUInt16LE(cursor + 32)
      names.push(zip.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8'))
      cursor += 46 + nameLength + extraLength + commentLength
    }
    return names
  }
  throw new Error('ZIP central directory not found')
}

test('the extension download includes install instructions and needs no local Markdown notes', () => {
  const first = buildZip()
  assert.deepEqual(buildZip(), first, 'packaging should remain deterministic')
  const names = entryNames(first)
  assert.ok(names.includes('manifest.json'))
  assert.ok(names.includes('INSTALL.txt'))
  assert.ok(names.some(name => name.startsWith('src/')))
  assert.ok(!names.some(name => name.toLowerCase().endsWith('.md')))
})

// manifest.json is always the first entry in the package.
function manifestIn(zip) {
  const nameLength = zip.readUInt16LE(26)
  assert.equal(zip.subarray(30, 30 + nameLength).toString('utf8'), 'manifest.json')
  const start = 30 + nameLength + zip.readUInt16LE(28)
  return JSON.parse(inflateRawSync(zip.subarray(start, start + zip.readUInt32LE(18))).toString('utf8'))
}

test('the store package carries nothing that belongs to a hand-loaded copy', () => {
  const zip = buildZip({ forStore: true })
  const manifest = manifestIn(zip)
  assert.equal(manifest.key, undefined)
  assert.ok(!JSON.stringify(manifest).includes('localhost'))
  assert.ok(!JSON.stringify(manifest).includes('127.0.0.1'))
  assert.ok(!entryNames(zip).includes('INSTALL.txt'))
  assert.ok(manifest.content_scripts.every(script => script.matches.length > 0))
  assert.ok(manifestIn(buildZip()).key, 'the hand-loaded copy keeps its pinned id')
})

test('the extension only asks for the sites it works on', () => {
  const manifest = manifestIn(buildZip({ forStore: true }))
  const allowed = /^https:\/\/(?:\*\.(?:netflix\.com|primevideo\.com|hotstar\.com|amazon\.(?:com|co\.uk|in|de|co\.jp))|coven-pi\.vercel\.app)\//
  const asked = [...manifest.host_permissions, ...manifest.content_scripts.flatMap(script => script.matches)]
  for (const pattern of asked) assert.match(pattern, allowed)
  assert.equal(manifest.optional_host_permissions, undefined)
  assert.deepEqual(manifest.permissions, ['storage'])
  assert.ok(manifest.description.length <= 132)
})

test('every file the manifest names is in the package', () => {
  const zip = buildZip({ forStore: true })
  const manifest = manifestIn(zip)
  const names = entryNames(zip)
  const wanted = [manifest.background.service_worker, manifest.action.default_popup,
    ...Object.values(manifest.icons), ...manifest.content_scripts.flatMap(script => script.js)]
  for (const file of wanted) assert.ok(names.includes(file), file)
})
