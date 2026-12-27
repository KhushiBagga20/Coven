import { useCallback, useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'

import * as studyApi from '@/features/study/api'
import { Blank, PaneShell, Problem, Spinner, type PaneProps } from '@/features/study/panes/shared'
import { PAGE } from '@/features/study/whiteboard/model'
import { drawPage } from '@/features/study/whiteboard/paint'
import { getSocket } from '@/lib/socket'
import type { CSSVars } from '@/lib/utils'

/** The shelf of whiteboards. Opening one leaves this page for the whole stage. */
export default function WhiteboardsPane({ roomId, subject, announce, openWhiteboard }: PaneProps & { openWhiteboard: (id: string) => void }) {
  const subjectId = subject?.id ?? null
  const [rows, setRows] = useState<studyApi.WhiteboardSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')

  const load = useCallback(async () => {
    if (!subjectId) return
    try {
      setRows((await studyApi.whiteboards(roomId, subjectId)).boards)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the whiteboards.')
      setRows((now) => now ?? [])
    }
  }, [roomId, subjectId])
  useEffect(() => {
    setRows(subjectId ? (studyApi.whiteboards.peek(roomId, subjectId)?.boards ?? null) : null)
    void load()
  }, [load, roomId, subjectId])

  useEffect(() => {
    const socket = getSocket()
    const here = (now: { boardId: string; here: { id: string; name: string }[] }) => setRows((all) => all?.map((row) => (row.id === now.boardId ? { ...row, here: now.here } : row)) ?? all)
    const changed = ({ roomId: where, kind }: { roomId: string; kind: string }) => { if (where === roomId && kind === 'whiteboards') void load() }
    socket.on('whiteboard:here', here)
    socket.on('study:changed', changed)
    return () => { socket.off('whiteboard:here', here); socket.off('study:changed', changed) }
  }, [load, roomId])

  if (!subject || !subjectId) return <Blank title="No subject" body="Pick or add a subject first." />

  const create = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const { board } = await studyApi.createWhiteboard(roomId, { subjectId, title: title.trim() || 'Untitled' })
      announce('whiteboards', subjectId)
      openWhiteboard(board.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That didn’t work. Try again.')
      setBusy(false)
    }
  }
  const remove = async (id: string) => {
    try {
      const reply = (await getSocket().timeout(8000).emitWithAck('whiteboard:delete', { boardId: id })) as { ok: boolean; error?: string }
      if (!reply.ok) throw new Error(reply.error ?? 'That didn’t work. Try again.')
      setRows((all) => all?.filter((row) => row.id !== id) ?? all)
      announce('whiteboards', subjectId)
    } catch (cause) {
      setError(cause instanceof Error && !/timed out/i.test(cause.message) ? cause.message : 'The server didn’t answer. Try again in a moment.')
    }
  }

  return (
    <PaneShell
      title="Whiteboards"
      description="Pages you all write on at once. Draw it, label it, and walk everyone through it."
      make={{ label: 'New whiteboard', count: rows?.length ?? null, form: (
        <form onSubmit={(event) => { event.preventDefault(); void create() }} className="mb-6 flex max-w-xl gap-2.5 max-sm:flex-col">
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} aria-label="What it’s about" placeholder="What’s it about?" className="field flex-1" />
          <button type="submit" disabled={busy} className="btn study-main">{busy ? 'Opening' : 'Start writing'}</button>
        </form>
      ) }}
    >
      {error && <div className="pb-4"><Problem message={error} /></div>}
      {rows === null ? <Spinner /> : rows.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-5 gap-y-7 pt-1">
          {rows.map((row, i) => <Board key={row.id} row={row} i={i} onOpen={() => openWhiteboard(row.id)} onDelete={() => void remove(row.id)} />)}
        </ul>
      )}
    </PaneShell>
  )
}

function Board({ row, i, onOpen, onDelete }: { row: studyApi.WhiteboardSummary; i: number; onOpen: () => void; onDelete: () => void }) {
  const [asking, setAsking] = useState(false)
  const names = row.here.map((person) => person.name)
  const pages = row.pageCount === 1 ? '1 page' : `${row.pageCount} pages`
  return (
    <li className="arrive group relative" style={{ '--i': Math.min(i, 8) } as CSSVars}>
      <button type="button" onClick={onOpen} className="block w-full rounded-[0.9rem] text-left outline-offset-4">
        <Cover row={row} />
        <span className="mt-3 block truncate pr-10 font-semibold">{row.title}</span>
        <span className="block truncate pr-10 text-mist">{names.length ? <span className="text-candle">{names.length > 2 ? `${names[0]} and ${names.length - 1} others are` : `${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'}`} in it now</span> : `${pages}, by ${row.createdBy.name}`}</span>
      </button>
      {asking ? (
        <div role="group" aria-label={`Delete ${row.title}?`} className="absolute inset-x-0 top-0 flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-[0.9rem] bg-void/92 px-3 text-center">
          <p className="font-semibold">Delete this for everyone?</p>
          <span className="flex gap-2"><button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-small">Keep it</button><button type="button" onClick={onDelete} className="btn btn-small btn-main">Delete</button></span>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} aria-label={`Delete ${row.title}`} title="Delete" className="btn btn-icon btn-quiet absolute bottom-0.5 right-0 size-10 min-h-10 text-mist!"><Trash2 aria-hidden className="size-4.5" /></button>
      )}
    </li>
  )
}

/** The first page, small. Pictures are left as blocks: nobody can read them at this size. */
function Cover({ row }: { row: studyApi.WhiteboardSummary }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d')
    if (!element || !ctx) return
    const scale = element.width / PAGE.width
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    drawPage(ctx, { paper: row.cover.paper, items: row.cover.items, dark: row.dark, picture: () => null, scale })
  }, [row.cover, row.dark])
  return <canvas ref={canvas} width={640} height={480} aria-hidden className="aspect-[4/3] w-full rounded-[0.9rem] shadow-[0_1rem_2rem_-1.2rem_#000] transition-transform duration-300 group-hover:-translate-y-1" />
}
