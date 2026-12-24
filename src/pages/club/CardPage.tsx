import { useState } from 'react'
import { Shuffle } from 'lucide-react'

import { MobiusMark } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { useClub } from '@/features/club/useClubState'
import { CourtCard } from '@/features/deck/CourtCard'
import { CardMaker } from '@/features/deck/CardMaker'
import { Face } from '@/features/deck/Face'
import { PIECE_NAMES, PIECES } from '@/features/deck/court'
import { SUIT_ORDER, SUITS } from '@/features/deck/inks'
import { courtOf, encodeCard, randomCard, type PlayerCard } from '@/features/deck/player'

/** Choosing who you are at the table. Nothing is saved until you say so. */
export default function CardPage() {
  const { me } = useClub()
  return me ? <Maker saved={me} /> : null
}

function Maker({ saved }: { saved: PlayerCard }) {
  const { saveAvatar, user } = useAuth()
  const [draft, setDraft] = useState(saved)
  const [state, setState] = useState<'idle' | 'saving' | 'account' | 'device'>('idle')
  const changed = encodeCard(draft) !== encodeCard(saved)
  const change = (next: PlayerCard) => {
    setDraft(next)
    setState('idle')
  }
  const name = `${PIECE_NAMES[PIECES[draft.piece]!]} of ${SUITS[SUIT_ORDER[draft.suit]!].name}`

  return (
    <div className="sheet grid items-start gap-x-16 gap-y-8 pb-10 pt-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:pt-12">
      <div className="lg:sticky lg:top-12">
        <div key={encodeCard(draft)} className="arrive mx-auto w-48 lg:w-full"><span className="lift"><CourtCard court={courtOf(draft)} title={name} /></span></div>
        <div className="mt-6 flex items-center justify-center gap-3 max-lg:hidden"><Face card={draft} className="size-11" /><p><span className="block font-semibold">{user?.name}</span><span className="block text-mist">{name}</span></p></div>
      </div>
      <div>
        <h1 className="title title-l">Your card</h1>
        <p className="mt-2 text-mist">It’s how friends see you at every table.</p>
        <CardMaker card={draft} onChange={change} className="mt-8" />
        <div className="sticky bottom-(--tabs) mt-8 flex flex-wrap items-center gap-3 bg-void py-4">
          <button
            type="button"
            disabled={!changed || state === 'saving'}
            onClick={async () => {
              setState('saving')
              setState(await saveAvatar(encodeCard(draft)))
            }}
            className="btn btn-main"
          >
            {state === 'saving' && <MobiusMark />}{state === 'saving' ? 'Saving' : 'Make this my card'}
          </button>
          <button type="button" onClick={() => change(randomCard())} className="btn"><Shuffle aria-hidden className="size-5" /> Deal me one</button>
          <p role="status" className="text-mist">{state === 'account' ? 'Saved. Everyone sees it now.' : state === 'device' ? 'Saved on this device only. The server didn’t take it.' : ''}</p>
        </div>
      </div>
    </div>
  )
}
