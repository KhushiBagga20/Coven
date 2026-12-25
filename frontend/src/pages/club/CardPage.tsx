import { useState } from 'react'
import { Shuffle } from 'lucide-react'

import { MobiusMark } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { useClub } from '@/features/club/useClubState'
import { encodeLook, randomLook, type Look } from '@/features/people/look'
import { Maker } from '@/features/people/Maker'
import { Mirror } from '@/features/people/Mirror'
import { ripple } from '@/features/play/Board'
import { useMediaQuery } from '@/hooks/useMediaQuery'

/** Choosing who you are at the table. Nothing is saved until you say so. */
export default function CardPage() {
  const { me } = useClub()
  return me ? <You saved={me} /> : null
}

function You({ saved }: { saved: Look }) {
  const { saveAvatar } = useAuth()
  const [draft, setDraft] = useState(saved)
  const [state, setState] = useState<'idle' | 'saving' | 'account' | 'device'>('idle')
  const wide = useMediaQuery('(min-width: 1024px)')
  const changed = encodeLook(draft) !== encodeLook(saved)
  const change = (next: Look) => {
    setDraft(next)
    setState('idle')
  }

  const keep = (
    <>
      <button
        type="button"
        disabled={!changed || state === 'saving'}
        onClick={async (event) => {
          const { left, top, width } = event.currentTarget.getBoundingClientRect()
          setState('saving')
          setState(await saveAvatar(encodeLook(draft)))
          ripple(left + width / 2, top, 14)
        }}
        className="btn btn-main btn-big max-lg:flex-1"
      >
        {state === 'saving' && <MobiusMark />}{state === 'saving' ? 'Saving' : 'This is me'}
      </button>
      <button type="button" onClick={() => change(randomLook())} aria-label="Surprise me" title="Surprise me" className="btn btn-big"><Shuffle aria-hidden className="size-5" /> <span className="max-sm:hidden">Surprise me</span></button>
      <p role="status" className="w-full text-center text-mist empty:hidden">{state === 'account' ? 'Saved. Everyone sees it now.' : state === 'device' ? 'Saved on this device only. The server didn’t take it.' : ''}</p>
    </>
  )

  return (
    <div className="sheet @container grid items-start gap-x-16 gap-y-4 pb-6 pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[auto_1fr]">
      <header className="max-lg:text-center lg:col-start-2">
        <h1 className="title title-l">Make yourself</h1>
        <p className="mt-2.5 text-[1.08rem] text-mist">You stand at the table like this, and your face is you in every game.</p>
      </header>
      {/* On a phone you stay in sight while you try things on. */}
      {wide ? (
        <div className="sticky top-20 row-span-2 row-start-1">
          <Mirror look={draft} tall="min(100svh - 21rem, 36rem)" />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{keep}</div>
        </div>
      ) : (
        <div className="sticky top-0 z-10 -mx-5 bg-void px-5 pb-2 pt-3"><Mirror look={draft} tall="clamp(10rem, 25svh, 15rem)" /></div>
      )}
      <Maker look={draft} onChange={change} />
      {!wide && <div className="sticky bottom-(--tabs) z-10 -mx-5 flex flex-wrap items-center gap-3 bg-void px-5 py-3">{keep}</div>}
    </div>
  )
}
