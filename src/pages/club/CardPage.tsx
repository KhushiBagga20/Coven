import { useState } from 'react'
import { motion } from 'framer-motion'
import { Shuffle } from 'lucide-react'

import { MobiusMark } from '@/components/mobius/Mobius'
import { useAuth } from '@/features/auth/AuthContext'
import { useClub } from '@/features/club/useClubState'
import { CourtCard } from '@/features/deck/CourtCard'
import { CardMaker } from '@/features/deck/CardMaker'
import { PIECE_NAMES, PIECES } from '@/features/deck/court'
import { SUIT_ORDER, SUITS } from '@/features/deck/inks'
import { courtOf, encodeCard, randomCard, type PlayerCard } from '@/features/deck/player'
import { ripple } from '@/features/play/Board'
import { Tilt } from '@/features/play/Tilt'
import { SPRING } from '@/lib/motion'

/** Choosing who you are at the table. Nothing is saved until you say so. */
export default function CardPage() {
  const { me } = useClub()
  return me ? <Maker saved={me} /> : null
}

function Maker({ saved }: { saved: PlayerCard }) {
  const { saveAvatar } = useAuth()
  const [draft, setDraft] = useState(saved)
  const [state, setState] = useState<'idle' | 'saving' | 'account' | 'device'>('idle')
  const changed = encodeCard(draft) !== encodeCard(saved)
  const change = (next: PlayerCard) => {
    setDraft(next)
    setState('idle')
  }
  const name = `${PIECE_NAMES[PIECES[draft.piece]!]} of ${SUITS[SUIT_ORDER[draft.suit]!].name}`

  return (
    <div className="sheet @container grid items-start gap-x-16 gap-y-6 pb-6 pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pt-20">
      <div className="lg:sticky lg:top-20">
        <Tilt className="mx-auto w-40 lg:w-[min(74%,calc((100svh-19rem)*5/7))]"><motion.span key={encodeCard(draft)} initial={{ rotateY: 70, scale: 0.94 }} animate={{ rotateY: 0, scale: 1 }} transition={SPRING.card} className="block"><span className="lift"><CourtCard court={courtOf(draft)} title={name} /></span></motion.span></Tilt>
        <p className="title title-m mt-6 text-center max-lg:hidden">{name}</p>
      </div>
      <div>
        <h1 className="title title-xl max-lg:text-center">Your card</h1>
        <p className="mt-3 text-[1.08rem] text-mist max-lg:text-center">It’s how your friends see you at every table.</p>
        <CardMaker card={draft} onChange={change} className="mt-5" />
        <div className="sticky bottom-(--tabs) flex flex-wrap items-center gap-3 bg-void py-4 lg:static lg:bg-transparent">
          <button
            type="button"
            disabled={!changed || state === 'saving'}
            onClick={async (event) => {
              const { left, top, width } = event.currentTarget.getBoundingClientRect()
              setState('saving')
              setState(await saveAvatar(encodeCard(draft)))
              ripple(left + width / 2, top, 14)
            }}
            className="btn btn-main btn-big max-sm:flex-1"
          >
            {state === 'saving' && <MobiusMark />}{state === 'saving' ? 'Saving' : 'Make this my card'}
          </button>
          <button type="button" onClick={() => change(randomCard())} aria-label="Deal me one" title="Deal me one" className="btn btn-big"><Shuffle aria-hidden className="size-5" /> <span className="max-sm:hidden">Deal me one</span></button>
          <p role="status" className="text-mist empty:hidden">{state === 'account' ? 'Saved. Everyone sees it now.' : state === 'device' ? 'Saved on this device only. The server didn’t take it.' : ''}</p>
        </div>
      </div>
    </div>
  )
}
