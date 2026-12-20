import { useCallback, useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import * as studyApi from '@/features/study/api'
import { Blank, Spinner, type PaneProps } from '@/features/study/panes/shared'

/**
 * Where the tab opens.
 *
 * Study used to land on the timer, which is the one thing here that does not
 * tell you anything — a countdown at 25:00 is the same countdown on the first
 * day and the last. What a person actually wants on opening is the answer to
 * "where am I with this subject, and what should I do next", and everything
 * needed to answer that already exists behind the other panes.
 *
 * So this reads rather than writes. Every number here is computed from work
 * already recorded, and every card is a way into the pane that owns it —
 * nothing on this page is a thing you can only do here.
 */
export default function HomePane({ roomId, subject, caps, go }: PaneProps) {
  const [progress, setProgress] = useState<studyApi.Progress | null>(null)
  const [failed, setFailed] = useState(false)

  const subjectId = subject?.id ?? null

  const load = useCallback(async () => {
    if (!subjectId) return
    try {
      const { progress: rows } = await studyApi.progress(roomId, subjectId)
      setProgress(rows)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [roomId, subjectId])

  useEffect(() => {
    /* What this subject showed last time, at once; the fresh list follows. */
    setProgress(subjectId ? (studyApi.progress.peek(roomId, subjectId)?.progress ?? null) : null)
    void load()
  }, [load, roomId, subjectId])

  if (!subject) return <Blank title="No subject" body="Pick or add a subject first." />
  if (failed) return <Blank title="That didn’t load" body="Switch subject and back to try again." />
  if (!progress) return <Spinner />

  const { quiz, coding, notes, resources, suggestions } = progress
  const ready = resources.ready ?? 0
  const accuracy = quiz.accuracy === null ? null : Math.round(quiz.accuracy * 100)
  if (quiz.answered === 0 && notes === 0 && coding.problems === 0 && ready === 0) return <FirstSteps go={go} canGenerate={Boolean(caps?.ai)} />

  const figures: [string, string, string][] = [
    ['mcq', accuracy === null ? '0' : `${accuracy}%`, accuracy === null ? 'questions answered' : `right, from ${quiz.answered} questions`],
    ['coding', String(coding.solved), `of ${coding.problems} problems solved`],
    ['notes', String(notes), notes === 1 ? 'page of notes' : 'pages of notes'],
    ['resources', String(ready), ready === 1 ? 'document on the shelf' : 'documents on the shelf'],
  ]
  const weak = quiz.weakest.slice(0, 3)
  const next = suggestions.slice(0, weak.length >= 3 ? 3 : 5)
  return (
    <div data-lenis-prevent className="h-full min-h-0 overflow-y-auto pb-12">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-4">
        {figures.map(([tab, figure, label]) => (
          <li key={tab}><button type="button" onClick={() => go(tab)} className="group w-full border-t-[1.5px] border-chalk pt-3 text-left"><span className="title block text-[clamp(2.8rem,6vw,5rem)] tabular-nums group-hover:text-[var(--study-accent)]">{figure}</span><span className="mt-1 block text-mist">{label}</span></button></li>
        ))}
      </ul>

      <div className="mt-12 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        {weak.length > 0 && (
          <section aria-labelledby="again">
            <h2 id="again" className="title title-m">Worth another go</h2>
            <ul className="mt-3">{weak.map((entry) => <Row key={entry.topic} title={entry.topic} line={`${Math.round(entry.accuracy * 100)}% right, out of ${entry.asked}`} onClick={() => go('mcq', entry.topic)} />)}</ul>
          </section>
        )}
        {next.length > 0 && (
          <section aria-labelledby="unwritten">
            <h2 id="unwritten" className="title title-m">On the syllabus, not in your notes</h2>
            <ul className="mt-3">{next.map((entry) => <Row key={`${entry.unit}-${entry.topic}`} title={entry.topic} line={entry.unit} onClick={() => go('notes', entry.topic)} />)}</ul>
          </section>
        )}
        {weak.length === 0 && next.length === 0 && <p className="max-w-[52ch] text-[1.1rem] text-mist lg:col-span-2">{subject.hasSyllabus ? 'Nothing outstanding. Answer a few more questions and the topics you slip on will turn up here.' : 'Put the course handout in the library and this fills up with what the course will examine.'}</p>}
      </div>
    </div>
  )
}

function Row({ title, line, onClick }: { title: string; line: string; onClick: () => void }) {
  return (
    <li className="border-b border-line">
      <button type="button" onClick={onClick} className="group flex w-full items-center gap-4 py-3.5 text-left -outline-offset-2">
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-mist">{line}</span></span>
        <ArrowRight aria-hidden className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
      </button>
    </li>
  )
}

/** The empty subject, given an order to do things in. Numbered because the order matters. */
function FirstSteps({ go, canGenerate }: { go: (tab: string) => void; canGenerate: boolean }) {
  const steps: [string, string, string, string][] = [
    ['Put the course handout in', 'We read the syllabus, and everything after this is written from it.', 'Open the library', 'resources'],
    ['Answer some questions', canGenerate ? 'On any topic. Each one marks itself and says why.' : 'This one needs an AI key on the server, and there isn’t one yet.', 'Get a set', 'mcq'],
    ['Start the clock', 'One timer for the whole room, so a session actually begins.', 'Open the timer', 'timer'],
  ]
  return (
    <div data-lenis-prevent className="h-full overflow-y-auto pb-12">
      <h2 className="title title-l max-w-[18ch]">Three things to get going</h2>
      <ol className="mt-8 max-w-4xl border-t-[1.5px] border-chalk">
        {steps.map(([title, body, action, tab], i) => (
          <li key={title} className="flex flex-wrap items-center gap-x-7 gap-y-3 border-b border-line py-6">
            <span aria-hidden className="title w-12 text-[3.4rem]">{i + 1}</span>
            <span className="min-w-60 flex-1"><span className="title title-s block">{title}</span><span className="mt-1 block text-mist">{body}</span></span>
            <button type="button" onClick={() => go(tab)} className="btn">{action}</button>
          </li>
        ))}
      </ol>
    </div>
  )
}
