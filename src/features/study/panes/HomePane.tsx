import { useCallback, useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import { Card } from '@/features/deck/Card'
import { cn, type CSSVars } from '@/lib/utils'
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
      <ul className="grid grid-cols-2 gap-3 pt-3 sm:gap-5 lg:grid-cols-4">
        {figures.map(([tab, figure, label], i) => (
          <li key={tab} className="arrive" style={{ '--i': i } as CSSVars}>
            <button type="button" onClick={() => go(tab)} className="block h-full w-full rounded-[1.1rem] text-left outline-offset-4 transition-[translate] duration-300 ease-(--spring) hover:-translate-y-2">
              <Card suit="clubs" rank={['A', '2', '3', '4'][i]!} className="h-full min-h-44 items-center justify-center px-5 py-12 text-center sm:min-h-56">
                <span className="title text-[clamp(2.8rem,6vw,4.6rem)] tabular-nums">{figure}</span>
                <span className="mt-2 text-bone/75">{label}</span>
              </Card>
            </button>
          </li>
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
    <li>
      <button type="button" onClick={onClick} className="group -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-[0.9rem] px-3 py-3 text-left -outline-offset-2 transition-colors hover:bg-deep">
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
      <h2 className="title title-l pt-[clamp(0rem,3svh,2rem)] text-center">Three things to get going</h2>
      <ol className="mx-auto mt-8 grid max-w-5xl gap-5 pt-2 md:grid-cols-3">
        {steps.map(([title, body, action, tab], i) => (
          <li key={title} className="arrive" style={{ '--i': i * 2 } as CSSVars}>
            <Card suit="clubs" rank={['A', '2', '3'][i]!} className={cn('h-full items-center justify-center px-8 py-14 text-center md:min-h-[min(25rem,50svh)]', i === 0 && 'md:-rotate-2', i === 2 && 'md:rotate-2')}>
              <span className="title title-m">{title}</span>
              <span className="mt-3 text-bone/75">{body}</span>
              <button type="button" onClick={() => go(tab)} className={cn('btn mt-6', i === 0 && 'btn-main')}>{action}</button>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}
