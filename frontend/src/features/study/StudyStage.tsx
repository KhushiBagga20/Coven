import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MessageCircleQuestion } from 'lucide-react'

import { CovenLoader } from '@/components/mobius/Mobius'
import * as studyApi from '@/features/study/api'
import { SubjectBar } from '@/features/study/SubjectBar'
import { Card } from '@/features/deck/Card'
import { hushBoard } from '@/features/play/Board'
import { StageTitle } from '@/features/play/StageTitle'
import { FocusTimer, TimerChip } from '@/features/study/FocusTimer'
import { sectionOf, sectionsFor, type StudyTab } from '@/features/study/sections'
import { StudySettings } from '@/features/study/StudySettings'
import { TutorContext, type Tutor as TutorHandle, type TutorAsk } from '@/features/study/tutorContext'
import { gateReason, useCapabilities } from '@/features/study/useCapabilities'
import { useStudyPreferences } from '@/features/study/useStudyPreferences'
import { useStudySync, useStudyTimer } from '@/features/study/useStudyTimer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn, type CSSVars } from '@/lib/utils'
import { lazyChunk } from '@/lib/lazyChunk'
import { petCue, useHoldPetScene } from '@/features/pet/petCues'

/* Each pane is its own chunk. The library pane pulls a PDF-shaped list, the
   notes pane pulls a markdown renderer and a diagram engine, and the coding
   pane pulls an entire editor — loading all of that to show a dashboard would
   make the cheapest thing here the slowest. */
const loadHome = () => import('@/features/study/panes/HomePane')
const PANE_CODE = [
  loadHome,
  () => import('@/features/study/panes/ResourcesPane'),
  () => import('@/features/study/panes/McqPane'),
  () => import('@/features/study/panes/NotesPane'),
  () => import('@/features/study/panes/CodingPane'),
  () => import('@/features/study/panes/ExplainersPane'),
  () => import('@/features/study/panes/WhiteboardsPane'),
] as const
const HomePane = lazyChunk(loadHome)
const ResourcesPane = lazyChunk(PANE_CODE[1])
const McqPane = lazyChunk(PANE_CODE[2])
const NotesPane = lazyChunk(PANE_CODE[3])
const CodingPane = lazyChunk(PANE_CODE[4])
const ExplainersPane = lazyChunk(PANE_CODE[5])
const WhiteboardsPane = lazyChunk(PANE_CODE[6])
const loadWhiteboard = () => import('@/features/study/whiteboard/Whiteboard')
const Whiteboard = lazyChunk(loadWhiteboard)
const loadTutor = () => import('@/features/study/Tutor')
const Tutor = lazyChunk(loadTutor)

/** The subject last open in each room, so a return visit can ask for its data straight away. */
const LAST_SUBJECT = 'huddle.study.subject'
const lastSubject = (roomId: string): string | null => {
  try {
    return (JSON.parse(localStorage.getItem(LAST_SUBJECT) ?? '{}') as Record<string, string>)[roomId] ?? null
  } catch {
    return null
  }
}
const rememberSubject = (roomId: string, subjectId: string) => {
  try {
    const all = JSON.parse(localStorage.getItem(LAST_SUBJECT) ?? '{}') as Record<string, string>
    localStorage.setItem(LAST_SUBJECT, JSON.stringify({ ...all, [roomId]: subjectId }))
  } catch {
    /* Storage refused: the first subject opens instead, which is what used to happen anyway. */
  }
}

/**
 * Start everything a visit to Study will want, at once.
 *
 * It used to be a queue: the subjects, then — once they arrived — the code for
 * the first pane, then that pane's data, a third of a second through the
 * tunnel each. With the subject remembered from last time, its data is asked
 * for alongside the subjects, and the other panes' code comes down in the
 * background so switching tabs never waits for a download.
 */
function prefetch(roomId: string, subjectId: string | null) {
  if (subjectId) {
    void studyApi.progress(roomId, subjectId).catch(() => undefined)
    void studyApi.resources(roomId, subjectId).catch(() => undefined)
    void studyApi.syllabus(roomId, subjectId).catch(() => undefined)
    /* The tutor opens on this conversation; have it before it is asked for. */
    void studyApi.assistantHistory(roomId, subjectId).catch(() => undefined)
  }
  void loadHome().catch(() => undefined)
  const rest = () => {
    PANE_CODE.slice(1).forEach((load) => void load().catch(() => undefined))
    void loadTutor().catch(() => undefined)
    void loadWhiteboard().catch(() => undefined)
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(rest, { timeout: 3000 })
  else setTimeout(rest, 1500)
}

/**
 * Study.
 *
 * Everything inside belongs to one subject rather than to the room. A room
 * studying three courses is the normal case, and a shelf that mixes them is
 * worse than useless: the search that grounds every generated question would
 * pull the wrong document and answer confidently from it. So the subject comes
 * first, and what you can do with it is listed under it: down the side where
 * there's room, across the top where there isn't.
 */
export function StudyStage({ roomId, selfId, insetRight = 0 }: { roomId: string; selfId: string | undefined; insetRight?: number }) {
  const [tab, setTab] = useState<StudyTab>('home')
  const [subjects, setSubjects] = useState<studyApi.Subject[] | null>(
    () => studyApi.subjects.peek(roomId)?.subjects ?? null,
  )
  const [subjectId, setSubjectId] = useState<string | null>(() => {
    const last = lastSubject(roomId)
    const known = studyApi.subjects.peek(roomId)?.subjects
    return known ? (known.find((row) => row.id === last)?.id ?? known[0]?.id ?? null) : last
  })
  useEffect(() => {
    if (subjectId) rememberSubject(roomId, subjectId)
  }, [roomId, subjectId])
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  /* A topic handed from the home page to whichever pane it points at, so
     "this is your weakest topic" is one click from a set about it rather than
     a name to remember and retype. */
  const [seed, setSeed] = useState<string | null>(null)

  const { preferences, theme, update } = useStudyPreferences(selfId)
  const timer = useStudyTimer(roomId, true)

  /* The pet keeps quiet while the room focuses, and stretches when the break comes. */
  const timerPhase = timer.snapshot?.phase ?? null
  const focusing = timerPhase === 'focus' && !!timer.snapshot?.running
  useHoldPetScene('focus', focusing)
  const lastPhase = useRef(timerPhase)
  useEffect(() => {
    if (lastPhase.current === 'focus' && (timerPhase === 'short' || timerPhase === 'long')) petCue('break')
    lastPhase.current = timerPhase
  }, [timerPhase])

  const loadSubjects = useCallback(async () => {
    try {
      const { subjects: rows } = await studyApi.subjects(roomId)
      setSubjects(rows)
      /* Keep whatever was open if it still exists, so a refresh triggered by
         somebody else's upload does not move the page underneath you. */
      setSubjectId((current) =>
        current && rows.some((row) => row.id === current) ? current : (rows[0]?.id ?? null),
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load subjects.')
      setSubjects([])
    }
  }, [roomId])

  useEffect(() => {
    prefetch(roomId, lastSubject(roomId))
    void loadSubjects()
  }, [roomId, loadSubjects])

  /* Asked separately from the subjects, and asked again if it does not land.
     What this server can do is what every generator here is gated on, so a
     dropped request for it must not read as a server with no keys. */
  const { caps, problem: capsProblem, checking: capsChecking, retry: retryCaps } =
    useCapabilities(roomId)

  /* Somebody else added a subject; the list is the one thing every pane shares
     so it is refreshed here rather than in each of them. */
  const announce = useStudySync(roomId, (kind) => {
    if (kind === 'subjects') void loadSubjects()
  })

  const subject = useMemo(
    () => subjects?.find((row) => row.id === subjectId) ?? null,
    [subjects, subjectId],
  )

  const [tutorOpen, setTutorOpen] = useState(false)
  const [handover, setHandover] = useState<TutorAsk | null>(null)

  /* The tutor lives up here rather than in any one pane, because the thing it
     is asked about comes from whichever pane happens to be open — a hint about
     a question, then the notes behind it, is one conversation. */
  const tutor = useMemo<TutorHandle>(
    () => ({
      available: Boolean(caps?.ai),
      reason: gateReason(caps, capsProblem, 'ai'),
      ask: (request) => {
        setTutorOpen(true)
        setHandover(request)
      },
      open: (focus = null) => {
        setTutorOpen(true)
        setHandover({ mode: 'ask', focus, message: '' })
      },
    }),
    [caps, capsProblem],
  )

  /* One open whiteboard has the whole stage, so there's room to write. It goes if its subject does. */
  const [board, setBoard] = useState<{ id: string; subjectId: string } | null>(null)
  if (board && subjects && !subjects.some((row) => row.id === board.subjectId)) setBoard(null)

  const go = useCallback((next: string, topic?: string) => {
    setTab(next as StudyTab)
    setSeed(topic ?? null)
  }, [])

  /* Room for the list of sections down the side, once the chat has had its share. */
  const wide = useMediaQuery(`(min-width: ${62 + insetRight}rem)`)
  const paneProps = { roomId, subject, caps, capsProblem, announce, selfId, go, seed }

  const none = subjects?.length === 0
  /* The board is company on the overview and a nuisance behind a page of notes. */
  const reading = !none && (tab !== 'home' || tutorOpen)
  useEffect(() => {
    hushBoard(reading)
    return () => hushBoard(false)
  }, [reading])
  const sections = sectionsFor(!!caps?.whiteboards)
  const section = sections.find((one) => one.id === sectionOf(tab)?.id)
  const openTimer = () => go(tab === 'timer' ? 'home' : 'timer')
  const subjectBar = (
    <SubjectBar
      roomId={roomId}
      subjects={subjects}
      adding={adding}
      setAdding={setAdding}
      activeId={subjectId}
      onPick={(id) => {
        setSubjectId(id)
        setSeed(null)
      }}
      onChanged={() => {
        void loadSubjects()
        announce('subjects')
      }}
    />
  )
  const tutorButton = (look: string, word?: string) => <button type="button" onClick={() => (tutorOpen ? setTutorOpen(false) : tutor.open())} disabled={!caps?.ai || !subject} aria-pressed={tutorOpen} title={gateReason(caps, capsProblem, 'ai') ?? 'Ask about this subject'} className={cn('btn', look, tutorOpen && 'btn-ink')}><MessageCircleQuestion aria-hidden className="size-4.5" /><span className={word}>Ask the tutor</span></button>

  if (board) {
    return (
      <Suspense fallback={<div className="stage"><CovenLoader mood="content" className="h-full" /></div>}>
        <Whiteboard roomId={roomId} boardId={board.id} look={cn('stage study-scope', theme === 'light' ? 'stock' : 'bg-void')} accent={preferences.accent} insetRight={insetRight} onClose={() => setBoard(null)} />
      </Suspense>
    )
  }

  return (
    <TutorContext.Provider value={tutor}>
      <div className={cn('stage study-scope', theme === 'light' && 'stock')} data-study-accent={preferences.accent} style={{ paddingRight: `${insetRight}rem`, fontSize: preferences.roomy ? '1.18rem' : undefined }}>
        {theme !== 'light' && <span aria-hidden className={cn('study-hush', reading && 'on')} />}
        {!wide && (
          <header className={cn('shrink-0', !none && 'border-b border-line')}>
            <div className="flex items-center justify-between gap-3 px-4 pt-3 sm:px-7 sm:pt-5">
              {subjectBar}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <TimerChip timer={timer} open={tab === 'timer'} onOpen={openTimer} />
                {tutorButton('btn-small max-sm:size-11 max-sm:px-0', 'max-sm:sr-only')}
                <StudySettings preferences={preferences} update={update} />
              </div>
            </div>
            {none ? <div className="h-3" /> : (
              <nav aria-label="In this subject" className="px-4 pb-3 pt-3 sm:px-7">
                <div className="grid grid-cols-3 gap-1 rounded-[0.9rem] bg-deep p-1">
                  {sections.map((one) => (
                    <button key={one.id} type="button" onClick={() => section?.id !== one.id && go(one.tabs[0]!.id)} aria-current={section?.id === one.id ? 'true' : undefined} className={cn('min-h-10 rounded-[0.65rem] font-semibold transition-colors', section?.id === one.id ? 'bg-chalk text-void' : 'text-mist hover:text-chalk')}>{one.label}</button>
                  ))}
                </div>
                {section && section.tabs.length > 1 && (
                  <div className="mt-2.5 flex gap-1.5 sm:gap-2">
                    {section.tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined} className={cn('flex min-h-10 flex-auto items-center justify-center gap-2 rounded-[0.65rem] border px-1.5 font-semibold', section.tabs.length > 3 && 'max-sm:text-[0.97rem] max-sm:[&_svg]:hidden', tab === id ? 'border-[var(--study-accent)] text-chalk' : 'border-line text-mist')}><Icon aria-hidden className="size-4.5" /> {label}</button>)}
                  </div>
                )}
              </nav>
            )}
          </header>
        )}

        <div className="relative flex min-h-0 flex-1">
          {wide && (
            <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-line px-4 pb-5 pt-6 [@media(max-height:50rem)]:pb-3 [@media(max-height:50rem)]:pt-4" data-lenis-prevent>
              <div className="px-3">{subjectBar}</div>
              {!none && (
                <nav aria-label="In this subject" className="mt-5 [@media(max-height:50rem)]:mt-2.5">
                  {sections.map((one) => (
                    <div key={one.id} className="mb-5 [@media(max-height:50rem)]:mb-2.5">
                      {one.tabs.length > 1 && <p id={`study-${one.id}`} className="px-3 pb-1.5 text-[0.95rem] text-dusk">{one.label}</p>}
                      <ul aria-labelledby={one.tabs.length > 1 ? `study-${one.id}` : undefined}>
                        {one.tabs.map(({ id, label, icon: Icon }) => (
                          <li key={id}><button type="button" onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined} className={cn('flex min-h-11 [@media(max-height:50rem)]:min-h-9.5 w-full items-center gap-3 rounded-[0.75rem] px-3 text-left text-[1.05rem] font-semibold transition-colors', tab === id ? 'bg-chalk text-void' : 'text-mist hover:bg-elevated hover:text-chalk')}><Icon aria-hidden className="size-5 shrink-0" /> {label}</button></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </nav>
              )}
              <div className="mt-auto space-y-2 pt-4 [@media(max-height:50rem)]:pt-1">
                <TimerChip timer={timer} open={tab === 'timer'} onOpen={openTimer} wide />
                <div className="flex gap-2">
                  {tutorButton('flex-1')}
                  <StudySettings preferences={preferences} update={update} />
                </div>
              </div>
            </aside>
          )}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 pt-5 sm:px-7 sm:pt-7"><div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
            {error && <p role="alert" className="shrink-0 pb-3 font-medium text-[var(--study-bad)]">{error}</p>}
            {/* Said once, here, rather than as a dead tooltip on six buttons. It says which machine
                the problem is on, because whoever is reading usually isn't running the server. */}
            {capsProblem && (
              <p role="alert" className="mb-4 flex shrink-0 flex-wrap items-center gap-3 rounded-[0.9rem] border border-[var(--study-bad)] px-4 py-3 font-medium text-[var(--study-bad)]">
                <span className="min-w-0 flex-1">{capsProblem} We can’t write anything new until the server answers. It isn’t your connection.</span>
                <button type="button" onClick={retryCaps} disabled={capsChecking} className="btn btn-small">{capsChecking ? 'Checking' : 'Try again'}</button>
              </p>
            )}
            <div className="min-h-0 flex-1">
              {tab === 'timer' ? <FocusTimer timer={timer} /> : subjects !== null && subjects.length === 0 ? (
                <div className="fade-end flex h-full flex-col items-center overflow-y-auto pt-[clamp(0.5rem,3svh,2rem)] text-center">
                  <StageTitle text="What are you studying?">Add a subject, then give it the course handout. Questions, notes and lessons are written from what your course actually covers.</StageTitle>
                  <button type="button" onClick={() => setAdding(true)} className="btn btn-main btn-big mt-7 shrink-0">Add your first subject</button>
                  {/* What you get, held as a hand. */}
                  <div aria-hidden className="mt-10 flex justify-center pb-10">
                    {['Questions', 'Notes', 'Lessons', 'One clock'].map((word, i) => (
                      <span key={word} className={cn('w-[min(24vw,min(11.5rem,22svh))]', i > 0 && '-ml-3')} style={{ rotate: `${(i - 1.5) * 5}deg`, translate: `0 ${Math.abs(i - 1.5) ** 2 * 5}px` }}>
                        <span className="arrive block" style={{ '--i': i * 2 } as CSSVars}><Card suit={i === 1 ? 'diamonds' : 'clubs'} className="aspect-[5/7] items-center justify-center"><span className="title text-[clamp(0.95rem,2.6vw,1.6rem)]">{word}</span></Card></span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div key={tab} className="arrive h-full min-h-0">
                  <Suspense fallback={<CovenLoader mood="content" className="h-full" />}>
                    {tab === 'home' && <HomePane {...paneProps} />}
                    {tab === 'explainers' && <ExplainersPane {...paneProps} />}
                    {tab === 'resources' && <ResourcesPane {...paneProps} />}
                    {tab === 'mcq' && <McqPane {...paneProps} />}
                    {tab === 'notes' && <NotesPane {...paneProps} />}
                    {tab === 'whiteboards' && <WhiteboardsPane {...paneProps} openWhiteboard={(id) => subject && setBoard({ id, subjectId: subject.id })} />}
                    {tab === 'coding' && <CodingPane {...paneProps} />}
                  </Suspense>
                </div>
              )}
            </div>
          </div></div>

          {/* Beside the work wherever there is room, because every question it answers is about
              something still on screen. Over it on a narrow one. */}
          {tutorOpen && subject && (
            <aside className="absolute inset-0 z-20 bg-void min-[84rem]:relative min-[84rem]:inset-auto min-[84rem]:w-[26rem] min-[84rem]:shrink-0 min-[84rem]:border-l min-[84rem]:border-line">
              <Suspense fallback={<CovenLoader mood="content" className="h-full" />}>
                <Tutor roomId={roomId} subjectId={subject.id} subjectName={subject.name} request={handover} onConsumed={() => setHandover(null)} onClose={() => setTutorOpen(false)} />
              </Suspense>
            </aside>
          )}
        </div>
      </div>
    </TutorContext.Provider>
  )
}
