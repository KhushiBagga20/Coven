import { createContext, useContext, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'

/**
 * The two controls every game has, wherever it wants to put them: the way back
 * to the shelf, and (for people playing) the way to end it for everyone.
 * The stage provides them; a table places them in its own header.
 */
export const GameChrome = createContext<{ onBack: () => void; end: ReactNode }>({ onBack: () => {}, end: null })

export function BackToGames({ label = false, className = 'btn btn-icon btn-quiet -ml-2.5' }: { label?: boolean; className?: string }) {
  const { onBack } = useContext(GameChrome)
  return <button type="button" onClick={onBack} title="All games" className={className}><ArrowLeft aria-hidden className="size-5" /><span className={label ? undefined : 'sr-only'}>All games</span></button>
}

export function EndGame() {
  return <>{useContext(GameChrome).end}</>
}
