import { useCallback, useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import { Card } from '@/features/deck/Card'
import { cn, type CSSVars } from '@/lib/utils'
import * as studyApi from '@/features/study/api'
import { Blank, PaneShell, Spinner, type PaneProps } from '@/features/study/panes/shared'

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
    ['coding', `${coding.solved}/${coding.problems}`, 'problems solved'],
    ['notes', String(notes), notes === 1 ? 'page of notes' : 'pages of notes'],
    ['resources', String(ready), ready === 1 ? 'document' : 'documents'],
  ]
  const weak = quiz.weakest.slice(0, 6)
  const next = suggestions.slice(0, 6)
  /* One thing to do now: what you slip on most, or else the biggest thing nobody has written about. */
  const slip = weak.find((entry) => entry.accuracy < 0.7)
  const first = slip
    ? { topic: slip.topic, why: `You got ${Math.round(slip.accuracy * 100)}% of these right last time.`, main: ['Practise it', 'mcq'], other: ['Read up on it', 'notes'] }
    : next[0]
      ? { topic: next[0].topic, why: `It’s in ${next[0].unit}, and there’s nothing written about it yet.`, main: ['Write the notes', 'notes'], other: ['Try some questions', 'mcq'] }
      : null
  return (
    <PaneShell title="Overview" description={first ? undefined : subject.hasSyllabus ? 'Nothing outstanding. Answer a few more questions and what you slip on turns up here.' : 'Put the course handout in the library and this fills up with what the course will examine.'}>
      {first && (
        <Card suit="diamonds" className="arrive flex-row flex-wrap items-center justify-between gap-x-8 gap-y-5 px-6 py-6 sm:px-8">
          <span className="min-w-0"><span className="block opacity-80">Do this next</span><span className="title title-l mt-1 block">{first.topic}</span><span className="mt-1.5 block opacity-80">{first.why}</span></span>
          <span className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => go(first.main[1]!, first.topic)} className="btn btn-ink">{first.main[0]}</button>
            <button type="button" onClick={() => go(first.other[1]!, first.topic)} className="btn bg-press/25! text-bone!">{first.other[0]}</button>
          </span>
        </Card>
      )}
      <ul className="mt-4 grid grid-cols-2 gap-3 @container sm:grid-cols-4">
        {figures.map(([tab, figure, label], i) => (
          <li key={tab} className="arrive" style={{ '--i': i + 1 } as CSSVars}>
            <button type="button" onClick={() => go(tab)} className="h-full w-full rounded-[1.1rem] bg-[var(--study-card)] px-5 py-4 text-left transition-colors hover:bg-[var(--study-card-strong)]">
              <span className="title block text-[2.1rem] tabular-nums leading-none">{figure}</span>
              <span className="mt-1.5 block text-mist">{label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-9 grid gap-x-12 gap-y-9 lg:grid-cols-2">
        {weak.length > 0 && (
          <section aria-labelledby="again">
            <h3 id="again" className="title title-m">How you’re doing</h3>
            <ul className="mt-2">{weak.map((entry) => <Row key={entry.topic} title={entry.topic} line={`${Math.round(entry.accuracy * 100)}% right, out of ${entry.asked}`} share={entry.accuracy} onClick={() => go('mcq', entry.topic)} />)}</ul>
          </section>
        )}
        {next.length > 0 && (
          <section aria-labelledby="unwritten">
            <h3 id="unwritten" className="title title-m">Not covered yet</h3>
            <ul className="mt-2">{next.map((entry) => <Row key={`${entry.unit}-${entry.topic}`} title={entry.topic} line={entry.unit} onClick={() => go('notes', entry.topic)} />)}</ul>
          </section>
        )}
      </div>
    </PaneShell>
  )
}

function Row({ title, line, share, onClick }: { title: string; line: string; /** How much of it you get right. */ share?: number; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group -mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-[0.9rem] px-3 py-3 text-left -outline-offset-2 transition-colors hover:bg-deep">
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-mist">{line}</span></span>
        {share !== undefined && <span aria-hidden className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-[var(--study-line)]"><span className={cn('block h-full rounded-full', share >= 0.7 ? 'bg-[var(--study-good)]' : 'bg-[var(--study-accent)]')} style={{ width: `${Math.round(share * 100)}%` }} /></span>}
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
            <Card suit="clubs" className={cn('h-full items-center justify-center px-8 py-14 text-center md:min-h-[min(25rem,50svh)]', i === 0 && 'md:-rotate-2', i === 2 && 'md:rotate-2')}>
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
