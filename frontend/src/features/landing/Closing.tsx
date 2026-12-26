import { useState } from 'react'
import { Plus, Shuffle } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Wordmark } from '@/components/coven/Wordmark'
import { useAuth } from '@/features/auth/AuthContext'
import { randomLook, type Look } from '@/features/people/look'
import { Maker } from '@/features/people/Maker'
import { Mirror } from '@/features/people/Mirror'
import { Board } from '@/features/play/Board'
import { Go } from '@/features/play/Curtain'

/** Making yourself, working. */
export function YourCard() {
  const [look, setLook] = useState<Look>({ pose: 0, back: 2, top: 0, legs: 3, hair: 25, dye: 0, face: 3, beard: 0, glasses: 1, skin: 3 })
  return (
    <section id="you" className="sheet grid items-start gap-x-20 gap-y-10 py-24 lg:grid-cols-2 lg:py-36">
      <div className="lg:sticky lg:top-28">
        <Mirror look={look} tall="clamp(15rem, 60svh, 33rem)" />
        <p className="mt-8 text-center"><button type="button" onClick={() => setLook(randomLook())} className="btn"><Shuffle aria-hidden className="size-5" /> Surprise me</button></p>
      </div>
      <div>
        <h2 className="title title-xl">Come as you like</h2>
        <p className="mb-7 mt-4 max-w-[44ch] text-[1.15rem] text-mist">Hair, face, clothes, how you stand. You’re at the table like this, and your face is you in every game. Have a go.</p>
        <Maker look={look} onChange={setLook} />
      </div>
    </section>
  )
}

const QUESTIONS = [
  { q: 'Does everyone need an account?', a: 'Yes. It takes a name, an email and a password, and it’s how your character and your spaces stay yours. After that, a link is all it takes to get into a friend’s space.' },
  { q: 'Who can get in?', a: 'Only people with the code. Spaces are private until you say otherwise, and whoever made one can change its code.' },
  { q: 'What can it play?', a: 'YouTube, a direct video link, or a file you upload. For Netflix and Prime Video there’s a browser extension that keeps everyone’s own player in step, so each person needs their own subscription.' },
  { q: 'What happens to a space we stop using?', a: 'It stays. The queue, the messages and the people are all there when you come back.' },
]

export function Questions() {
  return (
    <section id="questions" className="sheet grid items-start gap-x-20 gap-y-8 pb-28 lg:grid-cols-2 lg:pb-40">
      <h2 className="title title-xl">Fair questions</h2>
      <div className="border-b border-line">
        {QUESTIONS.map((item) => (
          <details key={item.q} name="questions" className="group border-t border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[1.15rem] font-semibold [&::-webkit-details-marker]:hidden">{item.q}<Plus aria-hidden className="size-5 shrink-0 transition-transform duration-300 ease-(--spring) group-open:rotate-45" /></summary>
            <p className="max-w-[60ch] pb-6 text-mist">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function LastCall() {
  const { user } = useAuth()
  return (
    <footer className="relative isolate overflow-hidden bg-hearts text-bone">
      <Board live={false} className="opacity-100 [--color-bone:#000]" />
      <div className="sheet max-w-none pb-8 pt-20 lg:pt-28">
        <h2 className="title text-[clamp(2.6rem,11.1vw,13.5rem)] font-black uppercase leading-[0.82]" style={{ fontStretch: '64%' }}>Thirteen to a suit.<br />Thirteen to a coven.</h2>
        <div className="mt-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-8">
          <p className="max-w-[30ch] text-[1.2rem] font-medium leading-snug">There’s a place in here with your name on it, and a chair for everyone you’d send the link to.</p>
          <Go to={user ? '/dashboard' : '/?signup'} className="btn btn-big btn-ink [--color-chalk:var(--color-press)]! [--color-void:var(--color-bone)]!">{user ? 'Go to your table' : 'Start a table'}</Go>
        </div>
        <div className="mt-20 flex items-center justify-between gap-4 border-t border-bone/35 pt-6 font-medium"><Wordmark className="text-[1.35rem]" /><p className="flex gap-5"><Link to="/privacy" className="link">Privacy</Link> © {new Date().getFullYear()}</p></div>
      </div>
    </footer>
  )
}
