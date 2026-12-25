/**
 * Documents on the study shelf: read whole, without holding the server up,
 * and found again when somebody asks about them.
 */
import assert from 'node:assert/strict'
import { writeFile, mkdtemp } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

import { PrismaClient } from '@prisma/client'
import { zipSync } from 'fflate'

import { readDocument } from '../src/services/documentReader.service.js'
import { chunk, extract, imagesIn } from '../src/services/extract.service.js'
import { hasLosses } from '../src/services/resource.service.js'
import { floorFor } from '../src/services/retrieval.service.js'
import { lane } from '../src/utils/lane.js'
import { api, makeRoom, makeUser, sleep, startServer, type Harness, type User } from './harness.js'

const whole = (text: string) => ({ text, pages: 1, pageOffsets: [0] })
const bytes = (text: string) => new TextEncoder().encode(text)
const students = Array.from({ length: 400 }, (_, i) => `Student ${i}, roll ${1000 + i}, section ${'ABC'[i % 3]}, ${40 + (i % 60)} marks`)

async function saved(name: string, content: string | Uint8Array) {
  const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'document-')), name)
  await writeFile(file, content)
  return file
}

const sheet = (rows: string) =>
  zipSync({
    'xl/workbook.xml': bytes('<workbook><sheets><sheet name="Marks" sheetId="1"/></sheets></workbook>'),
    'xl/sharedStrings.xml': bytes('<sst><si><t>Name</t></si><si><t>Flexbox</t></si><si><t>Grid</t></si></sst>'),
    'xl/worksheets/sheet1.xml': bytes(`<worksheet><sheetData>${rows}</sheetData></worksheet>`),
  })

describe('splitting a document into passages', () => {
  const texts = {
    'a list with no full stops': students.join('\n'),
    'one line that never ends': students.join('; '),
    'ordinary paragraphs': Array.from({ length: 60 }, (_, i) => `Paragraph ${i} is about topic ${i}. It costs 3.14 each! ${'More words follow here. '.repeat(i % 9)}`).join('\n\n'),
    'no spaces at all': Array.from({ length: 900 }, (_, i) => `नमस्ते${i}😀`).join(''),
    'something short': 'Just this.',
  }
  for (const [name, text] of Object.entries(texts)) {
    it(`keeps every word of ${name}`, () => {
      const passages = chunk(whole(text))
      assert.ok(passages.every((p) => p.text.length <= 2000 && p.text.isWellFormed()))
      assert.deepEqual(passages.map((p) => p.index), passages.map((_, i) => i))
      /* Each one picks up where the last left off, give or take the overlap. */
      let at = 0
      for (const passage of passages) {
        const found = text.indexOf(passage.text, Math.max(0, at - 201))
        assert.ok(found !== -1 && text.slice(at, found).trim() === '', `nothing skipped before passage ${passage.index}`)
        at = found + passage.text.length
      }
      assert.equal(text.slice(at).trim(), '')
      assert.equal(hasLosses(text, passages.map((p) => p.text)), false)
    })
  }

  it('does not repeat a short document as a second passage', () => {
    assert.equal(chunk(whole(texts['something short'])).length, 1)
    assert.equal(chunk(whole('')).length, 0)
  })

  it('cites the page the new words are on', () => {
    const pages = ['one', 'two', 'three'].map((word) => `${word} `.repeat(400).trim())
    const text = pages.join('\n\n')
    const pageOffsets = [0, pages[0]!.length + 2, pages[0]!.length + pages[1]!.length + 4]
    const passages = chunk({ text, pages: 3, pageOffsets })
    assert.equal(passages[0]!.page, 1)
    assert.equal(passages.at(-1)!.page, 3)
    for (const { page, text: words } of passages) assert.ok(words.includes(['one', 'two', 'three'][page! - 1]!))
  })

  it('takes a moment over a megabyte with no punctuation, not minutes', () => {
    const started = performance.now()
    assert.ok(chunk(whole('word, '.repeat(180_000))).length > 500)
    assert.ok(performance.now() - started < 1000)
  })

  it('notices a document that was only partly kept', () => {
    assert.equal(hasLosses(texts['a list with no full stops'], ['Student 0, roll 1000', 'marks']), true)
  })
})

describe('reading files', () => {
  it('reads past blank cells that somebody has coloured in', async () => {
    const file = await saved('marks.xlsx', sheet('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="4"/><c r="C1" t="s"><v>1</v></c></row><row r="2" s="1"/><row r="3"><c r="A3" s="4"/><c r="B3" t="s"><v>2</v></c><c r="C3"><v>42</v></c></row>'))
    assert.equal((await extract(file, '')).text, 'Marks\n\nName · Flexbox\nGrid · 42')
  })

  it('drops scripts, styles and comments from a page, and nothing else', async () => {
    const file = await saved('page.html', '<html><head><title>no</title></head><header>Top</header><p>One <b>bold</b> word</p><script>var no = "<p>"</script><!-- no --><p>Two &amp; three</p><table><tr><td>Name</td><td>Marks</td></tr></table><style>never closed')
    assert.equal((await extract(file, '')).text.replace(/\s+/g, ' '), 'Top One bold word Two & three Name Marks never closed')
  })

  for (const [name, content] of [['<', '<'], ['<script', '<script '], ['<!--', '<!-- '], ['<br', '<br ']] as const) {
    it(`is not held up by a page that is nothing but ${name}`, async () => {
      const file = await saved('bad.html', content.repeat(Math.floor(1_000_000 / content.length)))
      const started = performance.now()
      await extract(file, '')
      assert.ok(performance.now() - started < 2000)
    })
  }

  it('only unpacks the pictures it was asked for, and none that are enormous', () => {
    const archive = zipSync({
      'word/media/huge.png': new Uint8Array(20 * 1024 * 1024),
      'word/media/big.png': new Uint8Array(90_000).fill(1),
      'word/media/middling.jpg': new Uint8Array(50_000).fill(2),
      'word/media/small.png': new Uint8Array(20_000).fill(3),
      'word/media/bullet.png': new Uint8Array(100),
    })
    assert.deepEqual(imagesIn(Buffer.from(archive), 2).map((i) => [i.name, i.bytes.length, i.type]), [
      ['word/media/big.png', 90_000, 'image/png'],
      ['word/media/middling.jpg', 50_000, 'image/jpeg'],
    ])
  })

  it('reads on a thread of its own, leaving everything else moving', async () => {
    const file = await saved('long.csv', students.join('\n').repeat(200))
    let longest = 0
    let last = performance.now()
    const beat = setInterval(() => {
      longest = Math.max(longest, performance.now() - last)
      last = performance.now()
    }, 5)
    const { extracted } = await readDocument(file, 'text/csv')
    clearInterval(beat)
    assert.ok(extracted.text.length > 3_000_000)
    assert.ok(longest < 250, `held up for ${Math.round(longest)} ms`)
  })

  it('says what went wrong with a file that is not what it claims to be', async () => {
    await assert.rejects(readDocument(await saved('fake.docx', 'not a zip'), ''), /zip/i)
    await assert.rejects(readDocument('/nowhere/at-all.txt', ''), /ENOENT/)
  })
})

describe('taking turns', () => {
  it('runs no more at once than it should, in order, and turns away the rest', async () => {
    const inTurn = lane({ width: 2, waiting: 2, full: () => new Error('busy') })
    let running = 0
    let most = 0
    const order: number[] = []
    const job = (n: number) => () =>
      (async () => {
        most = Math.max(most, ++running)
        order.push(n)
        await sleep(10)
        running -= 1
        if (n === 1) throw new Error('one failed')
        return n
      })()
    const results = await Promise.allSettled([0, 1, 2, 3, 4].map((n) => inTurn(job(n))))
    assert.deepEqual(results.map((r) => (r.status === 'fulfilled' ? r.value : (r.reason as Error).message)), [0, 'one failed', 2, 3, 'busy'])
    assert.equal(most, 2)
    assert.deepEqual(order, [0, 1, 2, 3])
    assert.equal(await inTurn(job(5)), 5)
  })
})

it('judges relevance on the scale of the model in use', () => {
  assert.equal(floorFor('gemini'), 0.57)
  assert.equal(floorFor('azure', 'text-embedding-ada-002'), 0.78)
  assert.equal(floorFor('azure', 'text-embedding-3-small'), 0.35)
})

/* A stand-in for the model: words become numbers by counting them, and the
   tutor's answer is whatever it was sent, so a test can see what it was given. */
const vectorOf = (text: string) => {
  const counts = new Array<number>(512).fill(0)
  for (const word of text.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
    let hash = 7
    for (const letter of word) hash = (hash * 31 + letter.charCodeAt(0)) % 512
    counts[hash]! += 1
  }
  const length = Math.hypot(...counts) || 1
  return counts.map((n) => n / length)
}

describe('the shelf', () => {
  let h: Harness
  let user: User
  let room: { id: string }
  let subjectId = ''
  let asked = ''
  let down = false
  let limited = false
  let embedded = 0
  const model = createServer((req, res) => {
    let raw = ''
    req.on('data', (part) => (raw += part))
    req.on('end', () => {
      if (down) return res.writeHead(503).end('{}')
      const body = JSON.parse(raw) as { input?: string[]; messages?: { content: string }[] }
      res.setHeader('content-type', 'application/json')
      if (body.input) {
        if (limited && body.input[0] !== 'probe') return res.writeHead(429).end('{}')
        embedded += body.input.length
        return res.end(JSON.stringify({ data: body.input.map((text, index) => ({ index, embedding: vectorOf(text) })) }))
      }
      asked = body.messages!.map((m) => m.content).join('\n')
      res.end(JSON.stringify({ choices: [{ message: { content: 'An answer.' } }] }))
    })
  })

  type Row = { id: string; title: string; status: string; error: string | null; chunkCount: number }
  const shelf = async () => (await api<{ resources: Row[] }>(h.base, user, `/rooms/${room.id}/study/resources?subjectId=${subjectId}`)).resources
  const settled = async () => {
    for (let i = 0; i < 100; i++) {
      const rows = await shelf()
      if (rows.length && rows.every((r) => r.status === 'ready' || r.status === 'failed')) return rows
      await sleep(100)
    }
    throw new Error('still reading')
  }
  const upload = async (name: string, content: string, fields: [string, string][] = []) => {
    const form = new FormData()
    form.append('subjectId', subjectId)
    for (const [key, value] of fields) form.append(key, value)
    form.append('document', new Blob([content], { type: 'text/plain' }), name)
    const res = await fetch(`${h.base}/api/rooms/${room.id}/study/resources`, { method: 'POST', headers: { Authorization: `Bearer ${user.token}` }, body: form })
    return { status: res.status, body: (await res.json()) as { resource: Row; error?: string } }
  }
  const ask = (message: string) =>
    api<{ reply: { grounded: boolean; sources: string[] } }>(h.base, user, `/rooms/${room.id}/study/assistant`, { body: { subjectId, message } })

  before(async () => {
    await new Promise<void>((resolve) => model.listen(0, '127.0.0.1', resolve))
    const endpoint = `http://127.0.0.1:${(model.address() as AddressInfo).port}`
    h = await startServer({ AZURE_OPENAI_ENDPOINT: endpoint, AZURE_OPENAI_API_KEY: 'x', AZURE_EMBEDDING_ENDPOINT: endpoint, AZURE_EMBEDDING_API_KEY: 'x' })
    user = await makeUser(h.base, 'Aditi')
    room = await makeRoom(h.base, user)
    subjectId = (await api<{ subject: { id: string } }>(h.base, user, `/rooms/${room.id}/study/subjects`, { body: { name: 'Web' } })).subject.id
  })
  after(async () => {
    await h.stop()
    model.close()
  })

  it('indexes the whole of a list, under the name it was given, in any language', async () => {
    const { status, body } = await upload('कक्षा résumé.csv', students.join('\n'))
    assert.equal(status, 201)
    assert.equal(body.resource.title, 'कक्षा résumé.csv')
    const [row] = await settled()
    assert.equal(row!.status, 'ready', row!.error ?? '')
    assert.ok(row!.chunkCount >= 9, `${row!.chunkCount} passages`)
  })

  it('answers from the document that is about the question, and says when none is', async () => {
    await upload('flexbox.txt', 'Flexbox arranges children along an axis. The justify-content property spaces children along that main axis.')
    await settled()
    const about = await ask('How does flexbox arrange children along the main axis?')
    assert.deepEqual(about.reply, { ...about.reply, grounded: true, sources: ['flexbox.txt'] })
    assert.match(asked, /justify-content property/)
    assert.equal((await ask('Explain photosynthesis inside chloroplasts')).reply.grounded, false)
  })

  it('stops using a document the moment it is deleted', async () => {
    const row = (await shelf()).find((r) => r.title === 'flexbox.txt')!
    await api(h.base, user, `/rooms/${room.id}/study/resources/${row.id}`, { method: 'DELETE' })
    assert.equal((await ask('How does flexbox arrange children along the main axis?')).reply.grounded, false)
  })

  it('carries on after a restart with what was being read, and rereads what was only partly kept', async () => {
    await upload('second.txt', 'Grid places items in rows and columns.')
    const [second, first] = await settled()
    const db = new PrismaClient({ datasourceUrl: h.dbUrl })
    await db.resource.update({ where: { id: second!.id }, data: { status: 'processing' } })
    /* As the old version left it: "ready", with one scrap of it kept. */
    await db.resourceChunk.deleteMany({ where: { resourceId: first!.id, index: { gt: 0 } } })
    await db.$disconnect()

    await h.restart({ GAME_CACHE_DIR: await mkdtemp(path.join(os.tmpdir(), 'cache-')) })
    const db2 = new PrismaClient({ datasourceUrl: h.dbUrl })
    let kept = 0
    for (let i = 0; i < 60 && kept < first!.chunkCount; i++) {
      await sleep(100)
      kept = await db2.resourceChunk.count({ where: { resourceId: first!.id } })
    }
    await db2.$disconnect()
    assert.equal(kept, first!.chunkCount)
    assert.ok((await settled()).every((r) => r.status === 'ready'))

    const before = embedded
    await h.restart()
    await sleep(500)
    assert.ok(embedded - before <= 2, 'and only the once')
  })

  it('never leaves a document worse off for having been read again', async () => {
    const list = (await shelf()).find((r) => r.title.endsWith('.csv'))!
    const db = new PrismaClient({ datasourceUrl: h.dbUrl })
    const kept = () => db.resourceChunk.count({ where: { resourceId: list.id } })
    await db.resourceChunk.deleteMany({ where: { resourceId: list.id, index: { gt: 1 } } })

    limited = true
    await h.restart({ GAME_CACHE_DIR: await mkdtemp(path.join(os.tmpdir(), 'cache-')) })
    for (let i = 0; i < 150 && !h.log().includes('could not be read again'); i++) await sleep(100)
    assert.match(h.log(), /stays as it was/)
    assert.equal((await shelf()).find((r) => r.id === list.id)!.status, 'ready')
    assert.equal(await kept(), 2, 'what it had is still there')

    limited = false
    await h.restart()
    for (let i = 0; i < 100 && (await kept()) < list.chunkCount; i++) await sleep(100)
    assert.equal(await kept(), list.chunkCount, 'and the next start finishes the job')
    await db.$disconnect()
  })

  it('says to try again when the model is out of reach, and works once it is back', async () => {
    down = true
    await h.restart()
    const { body } = await upload('third.txt', 'Selectors choose which elements a rule applies to.')
    assert.equal(body.resource.status, 'pending')
    let row = (await shelf()).find((r) => r.title === 'third.txt')!
    for (let i = 0; i < 100 && row.status !== 'failed'; i++) {
      await sleep(100)
      row = (await shelf()).find((r) => r.title === 'third.txt')!
    }
    assert.match(row.error ?? '', /Try again/)
    down = false
  })

  it('refuses oversized fields instead of holding them in memory', async () => {
    const { status } = await upload('x.txt', 'x', [['title', 'a'.repeat(50_000)]])
    assert.equal(status, 400)
    assert.equal((await upload('twice.txt', 'Two titles.', [['title', 'a'], ['title', 'b']])).status, 201)
  })
})
