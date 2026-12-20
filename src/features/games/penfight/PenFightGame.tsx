import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleHelp, Crosshair, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { BackToGames, EndGame } from '@/features/party/chrome'
import { Lobby, Option, Picks } from '@/features/party/Lobby'
import { advance, createMatch, shoot, type PenMatch } from '../../../../server/src/games/penfight'
import { chooseBotShot, type Flick, type BotDifficulty } from './physics'
import type { GamePlayer, GameSnapshot, PenStyle } from '../types'
import PenFightTable, { type Aim } from './PenFightTable'
import './penfight.css'

const STYLES: { id: PenStyle; name: string; note: string }[] = [
  { id: 'classic', name: 'The Classic', note: 'White barrel, blue cap' },
  { id: 'gel', name: 'Gel Writer', note: 'Colour barrel, soft grip' },
  { id: 'fine', name: 'Fine Point', note: 'Dark barrel, steel clip' },
]
function PenPreview({ style, color = '#2e579d' }: { style: PenStyle; color?: string }) {
  return <svg viewBox="0 0 220 44" aria-hidden="true" className="pf-pen-preview">
    <defs><linearGradient id={`barrel-${style}`} x2="0" y2="1"><stop stopColor={style === 'classic' ? '#fefcf3' : style === 'fine' ? '#414fa7' : color} /><stop offset=".5" stopColor={style === 'classic' ? '#c0c5e5' : '#202e45'} /><stop offset="1" stopColor={style === 'classic' ? '#fdf7e1' : color} /></linearGradient></defs>
    <ellipse cx="110" cy="33" rx="89" ry="3" fill="#1f254f" opacity=".15" />
    <path d="M14 22 28 17V27Z" fill="#4e5eb7" /><rect x="27" y="17" width="132" height="10" rx="3" fill={`url(#barrel-${style})`} stroke="#5765be" strokeWidth=".4" />
    <rect x="154" y="15" width="47" height="14" rx="5" fill={color} /><path d="M162 15h33v3h-33Z" fill="#fcf8ec" opacity=".45" /><rect x="154" y="26" width="38" height="3" rx="1" fill={style === 'fine' ? '#8d97d1' : color} />
    {[142, 146].map(x => <rect key={x} x={x} y="17" width="2" height="10" fill="#243040" />)}
  </svg>
}
function localSnapshot(match: PenMatch): GameSnapshot { return { ...match, roomId: 'practice', serverNow: Date.now(), receivedAt: Date.now() } }

export default function PenFightGame({ snapshot, selfId, opponents, connected, error, send, members }: {
  snapshot: GameSnapshot | null; selfId?: string; opponents: GamePlayer[]; connected: boolean; error: string | null
  send: (event: string, payload?: Record<string, unknown>) => Promise<{ error?: string }>; members: GamePlayer[]
}) {
  const [local, setLocal] = useState<GameSnapshot | null>(null)
  const [mode, setMode] = useState<'bot' | 'local'>('bot')
  const [difficulty, setDifficulty] = useState<BotDifficulty>('chill')
  const [style, setStyle] = useState<PenStyle>('classic')
  /* Who you'd like to play: somebody's id, the practice rival, or whoever is next to you. */
  const [wanted, setRival] = useState<string | null>(null)
  const rival = wanted && (wanted === 'bot' || wanted === 'local' || opponents.some(p => p.id === wanted)) ? wanted : (opponents[0]?.id ?? 'bot')
  const opponent = opponents.find(p => p.id === rival)
  const [aim, setAim] = useState<Aim | null>(null)
  const [pending, setPending] = useState(false)
  const pendingRef = useRef(false)
  const [help, setHelp] = useState(false)
  const [precise, setPrecise] = useState(false)
  const [angle, setAngle] = useState(-90)
  const [power, setPower] = useState(60)
  const [sound, setSound] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const helpRef = useRef<HTMLDivElement>(null)
  const helpButton = useRef<HTMLButtonElement>(null)
  const [now, setNow] = useState(Date.now())
  // A room match always takes precedence over solo practice.
  const game = snapshot ?? local
  const isLocal = !snapshot && !!local
  const seatIndex = game?.players.findIndex(p => p.id === (isLocal ? 'you' : selfId)) ?? -1
  const seat: 0 | 1 | null = isLocal && mode === 'local' ? game!.turn : seatIndex === 0 || seatIndex === 1 ? seatIndex : null
  const canAim = !!game && game.phase === 'aim' && seat === game.turn && (isLocal || connected) && !pending && !help
  const displaySeat = seat ?? 0
  const clockNow = game ? now - game.receivedAt + game.serverNow : now
  const seconds = game ? Math.max(0, Math.ceil((game.deadline - clockNow) / 1000)) : 0
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer) }, [])
  useEffect(() => {
    if (snapshot) setLocal(null)
  }, [snapshot])
  useEffect(() => {
    setAim(null); setAngle(game?.turn === 1 ? 90 : -90)
  }, [game?.epoch, game?.seq, game?.turn])
  useEffect(() => {
    if (!local || snapshot || local.phase === 'over' || local.phase === 'aim') return
    const timer = setTimeout(() => setLocal(current => current?.seq === local.seq ? localSnapshot(advance(current, Math.max(Date.now(), current.deadline))) : current), Math.max(0, local.deadline - Date.now()))
    return () => clearTimeout(timer)
  }, [local, snapshot])
  useEffect(() => {
    if (!local || snapshot || help || mode !== 'bot' || local.turn !== 1 || local.phase !== 'aim') return
    const timer = setTimeout(() => {
      const shot = chooseBotShot(local.pens, 1, difficulty)
      setLocal(current => current?.seq === local.seq ? localSnapshot(shoot(current, shot, Date.now())) : current)
    }, 1000)
    return () => clearTimeout(timer)
  }, [local, mode, snapshot, difficulty, help])
  useEffect(() => () => { void audio.current?.close() }, [])
  useEffect(() => {
    if (!help) return
    const opener = helpButton.current
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setHelp(false); return }
      if (event.key !== 'Tab') return
      const nodes = helpRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if (!nodes?.length) return
      const first = nodes[0]!, last = nodes[nodes.length - 1]!
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); opener?.focus() }
  }, [help])
  const clickSound = useCallback(() => {
    if (!sound) return
    try {
      const ctx = audio.current ??= new AudioContext()
      void ctx.resume()
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.type = 'triangle'; osc.frequency.setValueAtTime(700, ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.05)
      gain.gain.setValueAtTime(0.07, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06)
      osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.07)
    } catch { /* Sound is optional; the shot is not. */ }
  }, [sound])
  const flick = useCallback(async (shot: Flick) => {
    if (!canAim || !game || pendingRef.current) return
    setAim(null); clickSound()
    if (isLocal) { setLocal(localSnapshot(shoot(game, shot, Date.now()))); return }
    pendingRef.current = true; setPending(true)
    try { await send('game:flick', { shot }) } finally { pendingRef.current = false; setPending(false) }
  }, [canAim, game, isLocal, send, clickSound])
  const start = async (opponent?: GamePlayer, localMode: 'bot' | 'local' = 'bot') => {
    if (pendingRef.current) return
    if (!opponent) {
      setMode(localMode)
      setLocal(localSnapshot(createMatch([{ id: 'you', name: localMode === 'local' ? 'Player 1' : 'You' }, { id: 'rival', name: localMode === 'bot' ? 'The backbencher' : 'Player 2' }], Date.now(), Date.now(), [style, 'gel'])))
      return
    }
    pendingRef.current = true; setPending(true)
    try { await send('game:start', { opponent, styles: [style, 'gel'] }) } finally { pendingRef.current = false; setPending(false) }
  }
  const exit = async () => {
    if (isLocal) setLocal(null)
    else if (game) await send('game:end')
  }
  const precisionShot = { dx: Math.cos(angle * Math.PI / 180), dz: Math.sin(angle * Math.PI / 180), power: power / 100, contact: 0 }
  const shownAim = canAim && precise ? precisionShot : aim
  const activeName = game?.players[game.turn].name ?? ''
  const status = !game ? ''
    : !isLocal && !connected ? 'Reconnecting'
    : game.phase === 'over' ? game.winner === seat ? 'You win' : `${game.players[game.winner!].name} wins`
    : game.phase === 'round' ? game.result?.winner === null ? 'Both fell. Nobody scores' : `${game.players[game.result!.winner!].name} takes the round`
    : game.phase === 'moving' ? 'Sliding'
    : pending ? 'Sending it'
    : seat === game.turn ? mode === 'local' && isLocal ? `${activeName}, your turn` : 'Your turn' : `${activeName} is lining one up`
  if (!game) return (
    <div className="h-full overflow-y-auto" data-lenis-prevent>
      <Lobby game="penfight" lead="The last-bench classic. Pull back, let go, and knock their pen off the desk before they get yours. First to three." players={members} error={error} ready={!opponent || (connected && !pending)} busy={pending} label={opponent ? `Challenge ${opponent.name}` : rival === 'local' ? 'Play on this screen' : 'Start practising'} onStart={() => void (opponent ? start(opponent) : start(undefined, rival === 'local' ? 'local' : 'bot'))}>
        <Option label="Your pen" hint="They all weigh the same. This is about style." stack>
          <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Your pen">{STYLES.map(p => <button key={p.id} type="button" aria-pressed={style === p.id} onClick={() => setStyle(p.id)} className="rounded-[0.9rem] border-[1.5px] border-line bg-deep px-3 pb-3 pt-1 text-left text-chalk hover:border-chalk aria-pressed:border-chalk aria-pressed:shadow-[0_0_0_2px_var(--color-chalk)]"><PenPreview style={p.id} /><span className="block font-semibold">{p.name}</span></button>)}</div>
        </Option>
        <Option label="Against" stack><Picks label="Against" items={[...opponents.map(p => ({ id: p.id, label: p.name, hint: 'In the room now' })), { id: 'bot', label: 'The backbencher', hint: 'Practice, on your own' }, { id: 'local', label: 'Pass and play', hint: 'Two people, one screen' }]} chosen={id => id === rival} onPick={setRival} /></Option>
        {rival === 'bot' && <Option label="How good is the backbencher?" stack><Picks label="Difficulty" items={[{ id: 'chill', label: 'Relaxed', hint: 'Room to learn' }, { id: 'sharp', label: 'Sharp', hint: 'Make every shot count' }] as const} chosen={id => difficulty === id} onPick={setDifficulty} /></Option>}
      </Lobby>
    </div>
  )
  return <section className="pf-world" aria-label="Pen Fight classroom">
    <div className="pf-scene"><PenFightTable snapshot={game} seat={displaySeat} viewSeat={isLocal && mode === 'local' ? 0 : displaySeat} enabled={canAim} dragEnabled={!precise} aim={shownAim} onAim={setAim} onFlick={shot => void flick(shot)} /></div>
    <header className="pf-bar">
      <BackToGames className="btn btn-icon pf-slip" />
      {game && <div className="pf-scoreboard pf-slip" aria-label="Score, first to three">{game.players.map((p, i) => <div key={p.id} className={game.turn === i && game.phase === 'aim' ? 'is-turn' : ''}><span className={`pf-ink pf-ink-${i}`} /><span className="pf-player-name" title={p.name}>{p.name}{i === seat && !isLocal ? ' (you)' : ''}</span><strong>{game.scores[i]}</strong></div>)}</div>}
      <div className="pf-tools">
        <button ref={helpButton} onClick={() => setHelp(v => !v)} aria-label="How to play" aria-expanded={help} className="btn btn-icon pf-slip"><CircleHelp size={20} /></button>
        <button onClick={() => setSound(v => !v)} aria-label={sound ? 'Mute pen sounds' : 'Enable pen sounds'} aria-pressed={sound} className="btn btn-icon pf-slip">{sound ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
        {isLocal ? <button className="btn btn-small pf-slip" onClick={() => void exit()}>Stop</button> : <EndGame />}
      </div>
    </header>
    {game && <>
      <div className="pf-turn-strip"><p role="status">{status}</p>{game.phase === 'aim' && !isLocal && <span className={seconds <= 8 ? 'pf-clock urgent' : 'pf-clock'} aria-label={`${seconds} seconds left`}>{seconds}s</span>}</div>
      <footer className="pf-footer">
        {canAim && <><div className="pf-power"><span>{shownAim ? `${Math.round(shownAim.power * 100)}% power` : 'Touch your pen and pull back'}</span><div><i style={{ width: `${(shownAim?.power ?? 0) * 100}%` }} /></div></div><button className="pf-precision-toggle" onClick={() => setPrecise(v => !v)} aria-expanded={precise}><Crosshair size={16} />{precise ? 'Drag controls' : 'Aim controls'}</button></>}
        {game.phase === 'aim' && !canAim && <span>{seat === null ? 'You’re watching this one.' : 'Flick near a tip to add spin.'}</span>}
      </footer>
      {precise && canAim && <div className="pf-precision pf-paper">
        <label>Direction <input aria-label="Shot direction" type="range" min="-180" max="180" value={angle} onChange={e => setAngle(+e.target.value)} /><output>{angle}°</output></label>
        <label>Power <input aria-label="Shot power" type="range" min="10" max="100" value={power} onChange={e => setPower(+e.target.value)} /><output>{power}%</output></label>
        <button className="btn btn-blue" onClick={() => void flick(precisionShot)}>Flick pen</button>
      </div>}
      {(game.phase === 'round' || game.phase === 'over') && <div className="pf-result-wrap"><div className="pf-paper pf-result" role="status">
        <h2>{status}</h2>
        <p>{game.result?.reason === 'timeout' ? 'Three missed turns.' : game.result?.winner === null ? 'Set them up and go again.' : game.phase === 'over' ? `${game.scores[0]} to ${game.scores[1]}.` : 'Whoever lost goes first.'}</p>
        {game.phase === 'over' ? <div className="pf-result-actions"><button className="btn btn-blue" disabled={pending || (!isLocal && !connected)} onClick={() => {
          if (isLocal) void start(undefined, mode)
          else if (seat !== null) void start(game.players[seat === 0 ? 1 : 0])
          else void exit()
        }}><RotateCcw size={16} />{seat === null ? 'Set up another' : 'Play again'}</button><button className="btn" onClick={() => void exit()}>Done</button></div> : <span className="pf-next-round">Next round in {seconds}</span>}
      </div></div>}
      {error && !isLocal && <p role="alert" className="pf-error pf-live-error">{error}</p>}
    </>}
    {help && <div className="pf-help-wrap" data-lenis-prevent><div className="pf-paper pf-help" ref={helpRef} role="dialog" aria-modal="true" aria-labelledby="pf-rules">
      <button className="btn btn-icon btn-quiet pf-close" onClick={() => setHelp(false)} aria-label="Close instructions" autoFocus><X size={20} /></button><h2 id="pf-rules">How to play</h2>
      <ol><li><strong>Touch your own pen.</strong> Pull backwards, away from where you want it to go. The arrow shows the shot.</li><li><strong>Pick your power.</strong> A little tug nudges. A big pull can send you off the desk too.</li><li><strong>Use the whole pen.</strong> Flick the middle to slide straight. Flick near an end to spin.</li><li><strong>Stay on the desk.</strong> Knock theirs off and keep yours on. Both fall? No point. First to three wins.</li></ol>
      <p>Aim controls also work with a keyboard. Use the arrow keys on each slider, then activate Flick pen. {isLocal ? 'Take your time: practice and pass-and-play have no turn timer. The practice rival waits while this guide is open.' : 'Room turns last 35 seconds, including while this guide is open. Three missed turns end the match.'}</p>
      <button className="btn btn-blue" onClick={() => setHelp(false)}>Got it</button>
    </div></div>}
  </section>
}
