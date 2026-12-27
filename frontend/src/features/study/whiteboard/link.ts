import type { Socket } from 'socket.io-client'

import { inOrder, type Box, type Item, type Paper, type ShapeKind } from './model'

/**
 * One open whiteboard, kept in step with everybody else's.
 *
 * What you do shows at once and goes into `outbox`. It's sent in order, one
 * message at a time, and only leaves the outbox when the server says it's
 * written down, so a dropped connection costs nothing: it all goes when the
 * line is back, and sending something twice does no harm.
 */
export type Page = { id: string; paper: Paper }
export type Person = { key: string; userId: string; name: string; pageId: string | null }
export type LivePiece = { id: string; kind: 'ink' | 'shape'; c: string; w: number; hl?: 1; s?: ShapeKind; p: number[] }
export type Cursor = { pageId: string; x: number; y: number; point: boolean; at: number; trail: { x: number; y: number; at: number }[] }

export type Meta = {
  status: 'opening' | 'open' | 'gone'
  title: string
  dark: boolean
  pages: Page[]
  people: Person[]
  leader: string | null
  /** Which of `people` is this window. */
  me: string
  connected: boolean
  saving: boolean
  problem: string | null
  canUndo: boolean
  canRedo: boolean
}

type Reply = { ok: boolean; later?: boolean; error?: string; [key: string]: unknown }
type Op = { pageId: string; put: Map<string, Item> } | { pageId: string; drop: string[] }
type Incoming = { items: Item[] } | { ids: string[] }
type Step = { pageId: string; before: Item[]; after: Item[] }

const BATCH = 100
const BATCH_NUMBERS = 45_000
const weight = (items: Iterable<Item>) => { let n = 0; for (const item of items) n += item.kind === 'ink' ? item.data.p.length : 60; return n }
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const LONGEST_HISTORY = 200

export class WhiteboardLink {
  meta: Meta = { status: 'opening', title: '', dark: false, pages: [], people: [], leader: null, me: '', connected: true, saving: false, problem: null, canUndo: false, canRedo: false }
  /** Strokes other people haven't finished, by who's drawing. */
  readonly live = new Map<string, { pageId: string; piece: LivePiece; at: number }>()
  readonly cursors = new Map<string, Cursor>()

  private readonly pages = new Map<string, Map<string, Item>>()
  private readonly sorted = new Map<string, Item[]>()
  /** Pages being fetched, and what's happened on them meanwhile. */
  private readonly loading = new Map<string, Incoming[]>()
  private outbox: Op[] = []
  private sending = false
  private closed = false
  private done: Step[] = []
  private undone: Step[] = []
  private readonly metaListeners = new Set<() => void>()
  private readonly inkListeners = new Set<() => void>()
  private readonly handlers: [string, (payload: any) => void][]
  onView: ((view: { from: string; pageId: string; view: Box }) => void) | null = null

  private readonly socket: Socket
  readonly boardId: string

  constructor(socket: Socket, boardId: string) {
    this.socket = socket
    this.boardId = boardId
    const ours = <T,>(handle: (payload: T) => void) => (payload: T & { boardId: string }) => { if (payload.boardId === boardId && !this.closed) handle(payload) }
    this.handlers = [
      ['connect', () => { this.tell({ connected: true }); if (!this.closed) void this.open(); void this.pump() }],
      ['disconnect', () => { this.live.clear(); this.cursors.clear(); this.tell({ connected: false }); this.ink() }],
      ['whiteboard:put', ours<{ pageId: string; items: Item[] }>(({ pageId, items }) => {
        for (const [from, one] of this.live) if (items.some((item) => item.id === one.piece.id)) this.live.delete(from)
        this.arrive(pageId, { items })
      })],
      ['whiteboard:drop', ours<{ pageId: string; ids: string[] }>(({ pageId, ids }) => this.arrive(pageId, { ids }))],
      ['whiteboard:pages', ours<{ pages: Page[] }>(({ pages }) => this.setPages(pages))],
      ['whiteboard:edit', ours<{ title: string; dark: boolean }>(({ title, dark }) => { this.tell({ title, dark }); this.ink() })],
      ['whiteboard:people', ours<{ people: Person[]; leader: string | null }>(({ people, leader }) => {
        const here = new Set(people.map((person) => person.key))
        for (const map of [this.live, this.cursors]) for (const from of map.keys()) if (!here.has(from)) map.delete(from)
        this.tell({ people, leader })
        this.ink()
      })],
      ['whiteboard:gone', ours(() => { this.outbox = []; this.tell({ status: 'gone', saving: false }) })],
      ['whiteboard:live', ours<{ from: string; pageId: string; piece: LivePiece }>(({ from, pageId, piece }) => this.follow(from, pageId, piece))],
      ['whiteboard:cursor', ours<{ from: string; pageId: string; x: number | null; y: number | null; point: boolean }>(({ from, pageId, x, y, point }) => {
        if (x === null || y === null) this.cursors.delete(from)
        else {
          const at = Date.now()
          const before = this.cursors.get(from)
          const trail = point && before?.pageId === pageId ? [...before.trail.filter((spot) => at - spot.at < 700), { x, y, at }] : []
          this.cursors.set(from, { pageId, x, y, point, at, trail })
        }
        this.ink()
      })],
      ['whiteboard:view', ours<{ from: string; pageId: string; view: Box }>((payload) => this.onView?.(payload))],
    ]
    for (const [event, handler] of this.handlers) socket.on(event, handler)
    this.meta.connected = socket.connected
    if (socket.connected) void this.open()
  }

  // ─── What the page watches ─────────────────────────────────────────────────

  subscribe = (listener: () => void) => { this.metaListeners.add(listener); return () => void this.metaListeners.delete(listener) }
  snapshot = () => this.meta
  onInk = (listener: () => void) => { this.inkListeners.add(listener); return () => void this.inkListeners.delete(listener) }

  private tell(change: Partial<Meta>) {
    this.meta = { ...this.meta, ...change }
    this.metaListeners.forEach((listener) => listener())
  }
  private ink(pageId?: string) {
    if (pageId) this.sorted.delete(pageId)
    this.inkListeners.forEach((listener) => listener())
  }

  /** What's on a page from the bottom up, or null while it's still coming. */
  items(pageId: string): Item[] | null {
    const page = this.pages.get(pageId)
    if (!page) return null
    let list = this.sorted.get(pageId)
    if (!list) this.sorted.set(pageId, (list = inOrder(page.values())))
    return list
  }
  item = (pageId: string, id: string) => this.pages.get(pageId)?.get(id)
  above = (pageId: string) => (this.items(pageId)?.at(-1)?.z ?? 0) + 1
  clearProblem = () => this.tell({ problem: null })

  // ─── Talking to the server ─────────────────────────────────────────────────

  private async ask(event: string, body: object): Promise<Reply | null> {
    try { return (await this.socket.timeout(12_000).emitWithAck(event, { boardId: this.boardId, ...body })) as Reply } catch { return null }
  }
  /** Asks until there's an answer, for as long as we're connected and still interested. */
  private async insist(event: string, body: object): Promise<Reply | null> {
    while (this.socket.connected && !this.closed) {
      const reply = await this.ask(event, body)
      if (reply && !reply.later) return reply
      await wait(500)
    }
    return null
  }

  private async open() {
    const reply = await this.insist('whiteboard:open', {})
    if (!reply || this.closed) return
    if (!reply.ok) return this.tell({ status: 'gone' })
    const board = reply.board as { title: string; dark: boolean; pages: Page[] }
    this.tell({ status: 'open', title: board.title, dark: board.dark, me: reply.key as string })
    this.setPages(board.pages)
    /* We may have missed something while we were away. */
    const had = [...this.pages.keys()]
    this.loading.clear()
    for (const pageId of had) void this.fetchPage(pageId)
    this.ink()
  }

  load(pageId: string) {
    if (!this.pages.has(pageId) && !this.loading.has(pageId)) void this.fetchPage(pageId)
  }
  private async fetchPage(pageId: string) {
    const meanwhile: Incoming[] = []
    this.loading.set(pageId, meanwhile)
    const reply = await this.insist('whiteboard:page', { pageId })
    /* Asked again since: that answer is the one to use. */
    if (this.loading.get(pageId) !== meanwhile) return
    this.loading.delete(pageId)
    if (!reply?.ok) return
    const page = new Map((reply.items as Item[]).map((item) => [item.id, item]))
    for (const change of meanwhile) apply(page, change)
    for (const op of this.outbox) if (op.pageId === pageId) apply(page, 'put' in op ? { items: [...op.put.values()] } : { ids: op.drop })
    this.pages.set(pageId, page)
    this.ink(pageId)
  }

  /** Something somebody else did. Yours, if it hasn't been sent yet, is still going to land on top of it. */
  private arrive(pageId: string, change: Incoming) {
    this.loading.get(pageId)?.push(change)
    const page = this.pages.get(pageId)
    if (!page) return this.ink()
    const mine = (id: string) => this.outbox.some((op) => op.pageId === pageId && ('put' in op ? op.put.has(id) : op.drop.includes(id)))
    apply(page, 'items' in change ? { items: change.items.filter((item) => !mine(item.id)) } : { ids: change.ids.filter((id) => !mine(id)) })
    this.ink(pageId)
  }

  private follow(from: string, pageId: string, piece: LivePiece) {
    if (!piece.p.length) this.live.delete(from)
    else {
      const before = this.live.get(from)
      const p = piece.kind === 'ink' && before?.piece.id === piece.id ? [...before.piece.p, ...piece.p] : piece.p
      this.live.set(from, { pageId, piece: { ...piece, p }, at: Date.now() })
    }
    this.ink()
  }

  private queue(op: Op) {
    const last = this.outbox.at(-1)
    const canJoin = last && last.pageId === op.pageId && !(this.sending && this.outbox.length === 1)
    if (canJoin && 'put' in last && 'put' in op && last.put.size + op.put.size <= BATCH && weight(last.put.values()) + weight(op.put.values()) < BATCH_NUMBERS) for (const [id, item] of op.put) last.put.set(id, item)
    else if (canJoin && 'drop' in last && 'drop' in op) last.drop.push(...op.drop)
    else this.outbox.push(op)
    if (!this.meta.saving) this.tell({ saving: true })
    void this.pump()
  }

  private async pump() {
    if (this.sending) return
    this.sending = true
    while (this.outbox.length && this.socket.connected) {
      const op = this.outbox[0]!
      const reply = await ('put' in op
        ? this.ask('whiteboard:put', { pageId: op.pageId, items: [...op.put.values()] })
        : this.ask('whiteboard:drop', { pageId: op.pageId, ids: op.drop }))
      if (!reply || reply.later) { await wait(400); continue }
      /* Emptied while we waited: the board is gone. */
      if (this.outbox[0] === op) this.outbox.shift()
      if (!reply.ok && !this.closed) {
        this.tell({ problem: reply.error ?? 'That didn’t save.' })
        void this.fetchPage(op.pageId)
      }
    }
    this.sending = false
    if (!this.outbox.length) {
      if (this.closed) this.letGo()
      else if (this.meta.saving) this.tell({ saving: false })
    }
  }

  // ─── Things you do ─────────────────────────────────────────────────────────

  /** Swap `before` for `after`: adding has no before, deleting has no after. */
  private swap(pageId: string, before: Item[], after: Item[]) {
    const page = this.pages.get(pageId)
    if (!page) return
    const kept = new Set(after.map((item) => item.id))
    const gone = before.filter((item) => !kept.has(item.id)).map((item) => item.id)
    apply(page, { ids: gone })
    apply(page, { items: after })
    if (gone.length) this.queue({ pageId, drop: gone })
    let batch = new Map<string, Item>()
    let heavy = 0
    for (const item of after) {
      const more = weight([item])
      if (batch.size && (batch.size >= BATCH || heavy + more > BATCH_NUMBERS)) { this.queue({ pageId, put: batch }); batch = new Map(); heavy = 0 }
      batch.set(item.id, item)
      heavy += more
    }
    if (batch.size) this.queue({ pageId, put: batch })
    this.ink(pageId)
  }
  /** `joined` makes it part of the last step, so one sweep of the rubber is one undo. */
  change(pageId: string, before: Item[], after: Item[], joined = false) {
    if (!before.length && !after.length) return
    const last = this.done.at(-1)
    if (joined && last?.pageId === pageId) { last.before.push(...before); last.after.push(...after) }
    else this.done.push({ pageId, before: [...before], after: [...after] })
    if (this.done.length > LONGEST_HISTORY) this.done.shift()
    this.undone = []
    this.swap(pageId, before, after)
    this.tellHistory()
  }
  private tellHistory() {
    const canUndo = this.done.length > 0, canRedo = this.undone.length > 0
    if (canUndo !== this.meta.canUndo || canRedo !== this.meta.canRedo) this.tell({ canUndo, canRedo })
  }
  /** Take back the last thing you did, never what somebody else did. Says which page it was on. */
  undo() { return this.step(this.done, this.undone, true) }
  redo() { return this.step(this.undone, this.done, false) }
  private step(from: Step[], to: Step[], back: boolean) {
    const step = from.pop()
    if (!step) return null
    to.push(step)
    this.swap(step.pageId, back ? step.after : step.before, back ? step.before : step.after)
    this.tellHistory()
    return step.pageId
  }

  sendLive = (pageId: string, piece: LivePiece) => { if (this.socket.connected && this.meta.people.length > 1) this.socket.emit('whiteboard:live', { boardId: this.boardId, pageId, piece }) }
  sendCursor = (pageId: string, at: { x: number; y: number } | null, point: boolean) => {
    if (this.socket.connected && this.meta.people.length > 1) this.socket.volatile.emit('whiteboard:cursor', { boardId: this.boardId, pageId, x: at?.x ?? null, y: at?.y ?? null, point })
  }
  sendView = (pageId: string, view: Box) => { if (this.socket.connected) this.socket.emit('whiteboard:view', { boardId: this.boardId, pageId, view }) }
  turn = (pageId: string) => { if (this.socket.connected) this.socket.emit('whiteboard:turn', { boardId: this.boardId, pageId }) }
  lead = (on: boolean) => { this.socket.emit('whiteboard:lead', { boardId: this.boardId, on }) }

  private setPages(pages: Page[]) {
    const there = new Set(pages.map((page) => page.id))
    for (const id of this.pages.keys()) if (!there.has(id)) { this.pages.delete(id); this.sorted.delete(id) }
    this.done = this.done.filter((step) => there.has(step.pageId))
    this.undone = this.undone.filter((step) => there.has(step.pageId))
    this.tell({ pages })
    this.tellHistory()
    this.ink()
  }

  private async tryTo(event: string, body: object) {
    let reply = this.socket.connected ? await this.ask(event, body) : null
    if (reply?.later) { await wait(600); reply = await this.ask(event, body) }
    if (reply?.ok) return reply
    this.tell({ problem: reply?.error ?? 'The server didn’t answer. Try that again in a moment.' })
    return null
  }
  private async changePages(change: object) {
    const reply = await this.tryTo('whiteboard:pages', { change })
    if (reply) this.setPages(reply.pages as Page[])
    return (reply?.added as string | undefined) ?? null
  }
  addPage = (after: string | null) => this.changePages({ do: 'add', after })
  removePage = (pageId: string) => this.changePages({ do: 'remove', pageId })
  setPaper = (pageId: string, paper: Paper) => this.changePages({ do: 'paper', pageId, paper })
  async edit(change: { title?: string; dark?: boolean }) {
    const before = { title: this.meta.title, dark: this.meta.dark }
    this.tell(change)
    this.ink()
    if (!(await this.tryTo('whiteboard:edit', change))) { this.tell(before); this.ink() }
  }

  /** Done with it. Anything still in the outbox is sent before we really go. */
  close() {
    if (this.closed) return
    this.closed = true
    this.onView = null
    if (this.socket.connected) this.socket.emit('whiteboard:close', { boardId: this.boardId })
    if (!this.outbox.length) this.letGo()
  }
  private letGo() {
    for (const [event, handler] of this.handlers) this.socket.off(event, handler)
  }
}

function apply(page: Map<string, Item>, change: Incoming) {
  if ('items' in change) for (const item of change.items) page.set(item.id, item)
  else for (const id of change.ids) page.delete(id)
}
