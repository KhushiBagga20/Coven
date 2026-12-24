import { CourtCard, type Court } from '@/features/deck/CourtCard'
import type { CSSVars } from '@/lib/utils'

/** Three cards held up from below the edge of a panel. */
export function Hand({ courts }: { courts: Court[] }) {
  return <div className="fan absolute inset-x-0 -bottom-14 h-full [--card:9.5rem] [--n:3] [--spread:13deg]">{courts.map((court, i) => <span key={i} style={{ '--i': i } as CSSVars}><span className="lift"><CourtCard court={court} /></span></span>)}</div>
}
