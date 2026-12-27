import { BookOpen, CirclePlay, Code2, Compass, ListChecks, NotebookPen, Presentation, type LucideIcon } from 'lucide-react'

export type StudyTab = 'home' | 'resources' | 'notes' | 'whiteboards' | 'explainers' | 'mcq' | 'coding' | 'timer'
export type Section = { id: string; label: string; tabs: { id: StudyTab; label: string; icon: LucideIcon }[] }

/**
 * Study, in the order you'd do it: see where you are, take something in, try
 * it. The side list and the phone's tabs are both drawn from this, so they
 * can't disagree. The timer isn't in it: it's the room's clock, not the
 * subject's, and has its own place in both.
 */
export const SECTIONS: Section[] = [
  { id: 'overview', label: 'Overview', tabs: [{ id: 'home', label: 'Overview', icon: Compass }] },
  { id: 'learn', label: 'Learn', tabs: [
    { id: 'resources', label: 'Library', icon: BookOpen },
    { id: 'notes', label: 'Notes', icon: NotebookPen },
    { id: 'whiteboards', label: 'Whiteboards', icon: Presentation },
    { id: 'explainers', label: 'Lessons', icon: CirclePlay },
  ] },
  { id: 'practise', label: 'Practise', tabs: [
    { id: 'mcq', label: 'Questions', icon: ListChecks },
    { id: 'coding', label: 'Problems', icon: Code2 },
  ] },
]

/** What this server can do. Whiteboards came later, so an older one is left without them. */
export const sectionsFor = (whiteboards: boolean) => (whiteboards ? SECTIONS : SECTIONS.map((section) => ({ ...section, tabs: section.tabs.filter((tab) => tab.id !== 'whiteboards') })))

export const sectionOf = (tab: StudyTab) => SECTIONS.find((section) => section.tabs.some((one) => one.id === tab))
