import { WhiteboardLink } from '@/features/study/whiteboard/link'
import { caught, fitScale, rubs, seen, settle, shifted, showing, topAt, zoomed, PAGE, type Item } from '@/features/study/whiteboard/model'

const lines = () => 1
const ink = (id: string, p: number[], z = 1): Item => ({ id, z, kind: 'ink', data: { c: 'ink', w: 4, p } })
const box = (id: string, x1: number, y1: number, x2: number, y2: number, z = 1): Item => ({ id, z, kind: 'shape', data: { s: 'box', c: 'ink', w: 4, x1, y1, x2, y2 } })

describe('finding things on a page', () => {
  const across = ink('across', [0, 100, 0.5, 200, 100, 0.5])
  test('a fast rubber catches a stroke it jumps over', () => {
    expect(rubs(across, { x: 100, y: 0 }, { x: 100, y: 200 }, 2, lines)).toBe(true)
    expect(rubs(across, { x: 300, y: 0 }, { x: 300, y: 200 }, 2, lines)).toBe(false)
  })
  test('a box is found by its edge and not by what is in the middle of it', () => {
    const items = [across, box('box', 50, 50, 150, 150, 2)]
    expect(topAt(items, { x: 50, y: 75 }, 3, lines)?.id).toBe('box')
    expect(topAt(items, { x: 100, y: 125 }, 3, lines)).toBeNull()
  })
  test('a loop catches what is mostly inside it', () => {
    const loop = [{ x: -10, y: 50 }, { x: 250, y: 50 }, { x: 250, y: 150 }, { x: -10, y: 150 }]
    expect(caught([across, ink('far', [500, 500, 0.5])], loop, lines).map((item) => item.id)).toEqual(['across'])
  })
  test('growing keeps the corner still', () => {
    const grown = shifted(box('b', 10, 10, 20, 20), { k: 2, from: { x: 10, y: 10 }, dx: 5, dy: 0 })
    expect(grown.data).toMatchObject({ x1: 15, y1: 10, x2: 35, y2: 30, w: 8 })
  })
})

describe('where the page sits', () => {
  const phone = { w: 375, h: 500 }, laptop = { w: 1300, h: 700 }
  test('whole and centred to begin with', () => {
    const view = settle({ s: 0, x: 0, y: 0 }, laptop)
    expect(view.s).toBe(fitScale(laptop))
    expect(view.x * 2 + PAGE.width * view.s).toBeCloseTo(laptop.w)
  })
  test('zooming keeps what is under your fingers there', () => {
    const start = settle({ s: 2, x: -800, y: -600 }, phone)
    const at = { x: 200, y: 200 }
    const next = zoomed(start, 1.5, at, phone)
    expect((at.x - next.x) / next.s).toBeCloseTo((at.x - start.x) / start.s)
  })
  test('a phone following a laptop sees everything the laptop does', () => {
    const lead = seen(settle({ s: 1.4, x: -500, y: -300 }, laptop), laptop)
    const view = seen(showing(lead, phone), phone)
    expect(view.x).toBeLessThanOrEqual(lead.x + 0.01)
    expect(view.y).toBeLessThanOrEqual(lead.y + 0.01)
    expect(view.x + view.w).toBeGreaterThanOrEqual(lead.x + lead.w - 0.01)
    expect(view.y + view.h).toBeGreaterThanOrEqual(lead.y + lead.h - 0.01)
  })
})

/** A server that keeps one page, with a line that can be cut. */
function fake() {
  const handlers = new Map<string, Set<(payload?: unknown) => void>>()
  const page = new Map<string, Item>()
  const state = { connected: true, lose: 0, refuse: '' }
  const answer = async (event: string, body: any) => {
    if (!state.connected || state.lose-- > 0) throw new Error('operation has timed out')
    state.lose = Math.max(0, state.lose)
    if (event === 'whiteboard:open') return { ok: true, key: 'me', board: { title: 'T', dark: false, pages: [{ id: 'p1', paper: 'dots' }] } }
    if (event === 'whiteboard:page') return { ok: true, items: [...page.values()] }
    if (state.refuse) return { ok: false, error: state.refuse }
    if (event === 'whiteboard:put') body.items.forEach((item: Item) => page.set(item.id, item))
    if (event === 'whiteboard:drop') body.ids.forEach((id: string) => page.delete(id))
    return { ok: true }
  }
  const socket = {
    get connected() { return state.connected },
    on: (event: string, handler: () => void) => { handlers.set(event, (handlers.get(event) ?? new Set()).add(handler)) },
    off: (event: string, handler: () => void) => handlers.get(event)?.delete(handler),
    emit: () => undefined,
    volatile: { emit: () => undefined },
    timeout: () => ({ emitWithAck: answer }),
  }
  const say = (event: string, payload?: object) => [...(handlers.get(event) ?? [])].forEach((handler) => handler(payload && { boardId: 'b', ...payload }))
  return { socket: socket as never, page, state, say, listening: () => [...handlers.values()].reduce((n, set) => n + set.size, 0) }
}
const settleDown = (ms = 0) => new Promise((done) => setTimeout(done, ms))
async function opened() {
  const server = fake()
  const link = new WhiteboardLink(server.socket, 'b')
  await settleDown()
  link.load('p1')
  await settleDown()
  return { server, link, ids: () => link.items('p1')!.map((item) => item.id) }
}
const dot = (id: string, z = 1) => ink(id, [1, 1, 0.5], z)

describe('staying in step', () => {
  test('drawn, undone and drawn again, on both sides', async () => {
    const { server, link, ids } = await opened()
    link.change('p1', [], [dot('a')])
    expect(ids()).toEqual(['a'])
    await settleDown()
    expect([...server.page.keys()]).toEqual(['a'])
    link.undo()
    await settleDown()
    expect(server.page.size).toBe(0)
    link.redo()
    await settleDown()
    expect([...server.page.keys()]).toEqual(['a'])
    expect(link.meta.saving).toBe(false)
  })
  test('undo takes back yours and leaves theirs', async () => {
    const { server, link, ids } = await opened()
    link.change('p1', [], [dot('mine')])
    await settleDown()
    server.say('whiteboard:put', { pageId: 'p1', items: [dot('theirs', 2)] })
    link.undo()
    expect(ids()).toEqual(['theirs'])
    expect(link.undo()).toBeNull()
  })
  test('drawn offline, it is sent when the line is back, and what was missed turns up', async () => {
    const { server, link, ids } = await opened()
    server.state.connected = false
    server.say('disconnect')
    link.change('p1', [], [dot('mine')])
    server.page.set('theirs', dot('theirs', 2))
    await settleDown()
    expect(link.meta.saving).toBe(true)
    server.state.connected = true
    server.say('connect')
    await settleDown(20)
    expect(ids()).toEqual(['mine', 'theirs'])
    expect([...server.page.keys()].sort()).toEqual(['mine', 'theirs'])
    expect(link.meta.saving).toBe(false)
  })
  test('an answer that never comes is asked for again', async () => {
    const { server, link } = await opened()
    server.state.lose = 1
    link.change('p1', [], [dot('a')])
    await settleDown(600)
    expect([...server.page.keys()]).toEqual(['a'])
  })
  test('turned down, it says why and shows what is really there', async () => {
    const { server, link, ids } = await opened()
    server.state.refuse = 'This page is full.'
    link.change('p1', [], [dot('a')])
    await settleDown(20)
    expect(link.meta.problem).toBe('This page is full.')
    expect(ids()).toEqual([])
  })
  test('closed with something unsent, it sends it before letting go', async () => {
    const { server, link } = await opened()
    link.change('p1', [], [dot('a')])
    link.change('p1', [], [dot('b')])
    link.close()
    await settleDown(20)
    expect([...server.page.keys()]).toEqual(['a', 'b'])
    expect(server.listening()).toBe(0)
  })
  test('one sweep of the rubber is one undo', async () => {
    const { link, ids } = await opened()
    link.change('p1', [], [dot('a'), dot('b', 2)])
    link.change('p1', [dot('a')], [])
    link.change('p1', [dot('b', 2)], [], true)
    expect(ids()).toEqual([])
    link.undo()
    expect(ids()).toEqual(['a', 'b'])
  })
})
