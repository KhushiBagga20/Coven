import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'

import { Lobby, Option, Picks, Tick } from '@/features/party/Lobby'
import { Segmented } from '@/features/party/Segmented'
import { ARCS, ARC_IDS, type ArcChoice } from './arcs'
import { MAX_SPECIALISTS, dealCounts, dealLine, maxFamily } from './helpers'
import type { MafiaOptions } from './types'

type Person = { id: string; name: string; you: boolean }
type Where = 'online' | 'table' | 'mixed'

const STORIES = [{ id: 'surprise' as ArcChoice, label: 'Surprise me', hint: 'One you haven’t played lately' }, ...ARC_IDS.map((id) => ({ id: id as ArcChoice, label: ARCS[id].name, hint: ARCS[id].label }))]
const WHERE: { id: Where; label: string; hint: string }[] = [
  { id: 'online', label: 'Online', hint: 'Everyone sees each other on the room’s call.' },
  { id: 'table', label: 'In one room', hint: 'Each phone is a private dossier. One more screen can be the town square.' },
  { id: 'mixed', label: 'Some of each', hint: 'People sitting together tap “At the table” on their phone.' },
]

/**
 * The terms of a game of Mafia. The story it tells has a look of its own, but
 * that begins when the cards are dealt; agreeing to them happens here, the
 * same way as for every other game.
 */
export function MafiaSetup({ players, error, starting, onStart }: { players: Person[]; error: string | null; starting: boolean; onStart: (options: MafiaOptions) => void }) {
  const [arc, pickArc] = useState<ArcChoice>(savedArc)
  const chooseArc = (next: ArcChoice) => {
    pickArc(next)
    try {
      localStorage.setItem(ARC_KEY, next)
    } catch {
      /* Private mode: it just won't be remembered. */
    }
  }
  const [where, setWhere] = useState<Where>('online')
  const [night, setNight] = useState(30)
  const [day, setDay] = useState(90)
  const [vote, setVote] = useState(30)
  const [reveal, setReveal] = useState(true)
  const [godfather, setGodfather] = useState(true)
  const [jester, setJester] = useState(false)
  const [story, setStory] = useState(false)
  const [openingDiscussion, setOpeningDiscussion] = useState(true)
  const [randomPowers, setRandomPowers] = useState(true)
  /* The host's own deal. Null is "recommended for this many" — and stays that way as people come and go. */
  const [familyWanted, setFamily] = useState<number | null>(null)
  const [doctorsWanted, setDoctors] = useState<number | null>(null)
  const [detectivesWanted, setDetectives] = useState<number | null>(null)
  /* AI regulars fill the empty chairs: enough for a game by default, more if you like. */
  const [aiWanted, setAi] = useState(() => Math.max(0, 4 - players.length))
  const ai = Math.max(0, Math.min(aiWanted, 12 - players.length))
  const n = players.length + ai
  const can = n >= 4 && n <= 12
  /*
   * Automatic: how many Family, Doctors and Inspectors is rolled in secret
   * from the size of the table — nobody, the host included, knows. Choose:
   * the host sets the numbers, and that exact deal is what's dealt.
   */
  const auto = randomPowers
  const custom = { godfather, jester, family: familyWanted, doctors: doctorsWanted, detectives: detectivesWanted }
  const deal = dealCounts(Math.max(4, n), custom)
  const room = Math.max(4, n) - deal.family - deal.jester
  const customised = familyWanted !== null || doctorsWanted !== null || detectivesWanted !== null

  return (
    <Lobby
      game="mafia"
      lead="Somebody at this table works for the Family. By morning, somebody else will be dead. Read your card, trade alibis, then find them."
      players={players}
      error={error}
      ready={can}
      busy={starting}
      label={starting ? 'Dealing' : 'Deal the cards'}
      note={n < 4 ? 'It takes four. Add an AI player, or wait for friends.' : `${n} at the table.`}
      onStart={() => onStart({ nightSeconds: night, daySeconds: day, voteSeconds: vote, reveal, godfather, jester, together: where === 'table', bots: ai, story, openingDiscussion, arc, randomPowers: auto, family: auto ? null : familyWanted, doctors: auto ? null : doctorsWanted, detectives: auto ? null : detectivesWanted })}
    >
      <Option label="The story" hint={arc === 'surprise' ? 'Same rules, a different world each time.' : ARCS[arc].blurb} stack><Picks label="The story" items={STORIES} chosen={(id) => arc === id} onPick={chooseArc} /></Option>
      <Option label="AI players" hint="They argue, lie and vote, to fill the empty chairs."><Stepper label="AI player" value={ai} min={0} max={12 - players.length} onChange={setAi} /></Option>
      <Option label="Where is everyone?" stack><Picks label="Where is everyone?" items={WHERE} chosen={(id) => where === id} onPick={setWhere} /></Option>
      <details className="border-b border-line py-4">
        <summary className="cursor-pointer font-semibold">Change the rules</summary>
        <div className="mt-3">
          <Tick label="Keep the deal a secret" hint={auto ? 'Nobody knows how many Family, Doctors and Inspectors there are, you included.' : dealLine(n, custom)} on={auto} onChange={setRandomPowers} />
          {!auto && (
            <>
              <Option label="The Family" hint={`Up to ${maxFamily(Math.max(4, n))} at this table.`}><Stepper label="Family" value={deal.family} min={1} max={maxFamily(Math.max(4, n))} onChange={setFamily} /></Option>
              <Option label="Doctors" hint="Each saves one life a night."><Stepper label="Doctor" value={deal.doctors} min={0} max={Math.min(MAX_SPECIALISTS, room)} onChange={setDoctors} /></Option>
              <Option label="Inspectors" hint={deal.detectives > 1 ? 'They share one case file.' : 'Checks one person a night.'}><Stepper label="Inspector" value={deal.detectives} min={0} max={Math.min(MAX_SPECIALISTS, room - deal.doctors)} onChange={setDetectives} /></Option>
              {customised && <button type="button" onClick={() => { setFamily(null); setDoctors(null); setDetectives(null) }} className="link my-4">Use the recommended numbers</button>}
            </>
          )}
          <Option label="Night"><Segmented label="Night" values={[30, 45, 60]} value={night} onChange={setNight} format={(v) => `${v}s`} /></Option>
          <Option label="Discussion"><Segmented label="Discussion" values={[60, 90, 120, 180]} value={day} onChange={setDay} format={(v) => `${v}s`} /></Option>
          <Option label="Voting"><Segmented label="Voting" values={[20, 30, 45, 60]} value={vote} onChange={setVote} format={(v) => `${v}s`} /></Option>
          <Tick label="Tell the story first" hint="The rules, narrated. You can skip it." on={story} onChange={setStory} />
          <Tick label="Meet before nightfall" hint="45 seconds to trade alibis before anyone can be killed." on={openingDiscussion} onChange={setOpeningDiscussion} />
          <Tick label="Reveal the dead" hint="Show a role when its owner dies." on={reveal} onChange={setReveal} />
          <Tick label="The Godfather" hint="For 7 or more. Looks innocent to the Inspector." on={godfather} onChange={setGodfather} />
          <Tick label="The Jester" hint="For 6 or more. Wins if the town hangs them." on={jester} onChange={setJester} />
        </div>
      </details>
    </Lobby>
  )
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <span className="flex items-center gap-2">
      <button type="button" aria-label={`One fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="btn btn-icon"><Minus aria-hidden className="size-4.5" /></button>
      <span className="title min-w-9 text-center text-[1.6rem] tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`One more ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="btn btn-icon"><Plus aria-hidden className="size-4.5" /></button>
    </span>
  )
}

const ARC_KEY = 'huddle:mafia-story'
function savedArc(): ArcChoice {
  try {
    const saved = localStorage.getItem(ARC_KEY)
    return saved && (saved === 'surprise' || (ARC_IDS as readonly string[]).includes(saved)) ? (saved as ArcChoice) : 'surprise'
  } catch {
    return 'surprise'
  }
}

