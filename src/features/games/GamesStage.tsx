import { Suspense, useEffect, useMemo, useRef, useState } from 'react'

import { isGameId } from '@/components/coven/games'
import { CovenLoader } from '@/components/mobius/Mobius'

import { useGameSession } from '@/features/games/useGameSession'
import type { GamePlayer } from '@/features/games/types'
import { DrawSetup, DrawTable, type DrawView } from '@/features/party/DrawGame'
import { KnowMeSetup, KnowMeTable, type KnowMeView } from '@/features/party/KnowMe'
import { WordleSetup, WordleTable, type WordleView } from '@/features/party/wordle/Wordle'
import { QuizTable, SongQuizSetup, TriviaSetup, type QuizView } from '@/features/party/Quiz'
import { GamePicker, type GameId } from '@/features/party/GamePicker'
import { TruthDareSetup, TruthDareTable, type TruthDareView } from '@/features/party/TruthDare'
import { useParty, type PartyState } from '@/features/party/useParty'
import { MafiaSetup } from '@/features/party/mafia/MafiaSetup'
import { MafiaTable } from '@/features/party/mafia/MafiaTable'
import type { MafiaOptions, MafiaView } from '@/features/party/mafia/types'
import type { useMeshCall } from '@/features/room-panel/useMeshCall'
import type { Character } from '@/lib/characters'
import { EndGameButton } from '@/features/party/EndGameButton'
import { FightKaroStage } from '@/features/fightkaro/FightKaroStage'
import { Lobby } from '@/features/party/Lobby'
import { Poster } from '@/features/play/Poster'
import { GameChrome } from '@/features/party/chrome'
import { cn } from '@/lib/utils'
import { lazyChunk } from '@/lib/lazyChunk'
import { petCue } from '@/features/pet/petCues'
import type { GeoOptions, GeoView } from '@/features/party/geo/types'


const PenFightGame = lazyChunk(() => import('@/features/games/penfight/PenFightGame'))
const GeoSetup = lazyChunk(() => import('@/features/party/geo/GeoGame').then(m => ({ default: m.GeoSetup })))
const GeoTable = lazyChunk(() => import('@/features/party/geo/GeoGame').then(m => ({ default: m.GeoTable })))

/** Everyone standing in the room, as the lobby needs them. */
export type GameCandidate = { id: string; name: string; you: boolean; character?: Character }

/**
 * Play: the shelf, and whatever the room has taken off it.
 *
 * It fills the space under the bar and adds no toolbar. Each table has one
 * header of its own, and the way out lives in it (see `chrome`).
 */
export function GamesStage({
  roomId,
  selfId,
  members,
  insetRight = 0,
  call = null,
  initialGame,
  onFightActive,
}: {
  roomId: string
  initialGame?: string | null
  onFightActive?: (active: boolean) => void
  selfId: string | undefined
  members: GameCandidate[]
  insetRight?: number
  /** The room's call, for games played face to face (Mafia's table of faces). Never a new call. */
  call?: ReturnType<typeof useMeshCall> | null
}) {
  const { snapshot, connected, error: penError, send } = useGameSession(roomId, true)
  const party = useParty(roomId)
  const [screen, setScreen] = useState<GameId | 'picker'>(isGameId(initialGame) ? initialGame : 'picker')
  /* FightKaro is a whole game of its own in a frame, so nothing of it loads until somebody steps in. */
  const [fighting, setFighting] = useState(false)
  useEffect(() => { if (screen !== 'fightkaro') setFighting(false) }, [screen])
  useEffect(() => { onFightActive?.(fighting); return () => onFightActive?.(false) }, [fighting, onFightActive])
  const [songQuizStarting, setSongQuizStarting] = useState(false)
  const [geoStarting, setGeoStarting] = useState(false)
  const startGeo = async (options: GeoOptions) => {
    setGeoStarting(true)
    try { await party.start('geo', options) } finally { setGeoStarting(false) }
  }

  /*
   * When somebody starts a party game, everyone in Play is taken to it — the
   * room is one table. Only on the moment it starts, though: someone who backs
   * out to the picker afterwards is allowed to stay there.
   */
  const lastGame = useRef<string | null>(null)
  useEffect(() => {
    const game = party.party?.game ?? null
    /* A game that's already over is no reason to pull anybody away from the shelf. */
    const over = (party.party?.view as { phase?: string } | undefined)?.phase === 'over'
    if (game && !over && game !== lastGame.current) setScreen(current => current === 'fightkaro' ? current : game as GameId)
    lastGame.current = game
    // Only when the game changes: backing out of one mid-way is allowed to stick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party.party?.game])

  const lastPen = useRef<number | null>(null)
  useEffect(() => {
    if (snapshot && snapshot.epoch !== lastPen.current) setScreen(current => current === 'fightkaro' ? current : 'penfight')
    lastPen.current = snapshot?.epoch ?? null
  }, [snapshot])

  const seat = useMemo<0 | 1 | null>(() => {
    if (!snapshot || !selfId) return null
    const index = snapshot.players.findIndex((player) => player.id === selfId)
    return index === 0 || index === 1 ? index : null
  }, [snapshot, selfId])

  const partyView = party.party?.view as { phase?: string; players?: GamePlayer[] } | undefined
  const partyRunning = !!party.party && partyView?.phase !== 'over'
  const penRunning = screen === 'penfight' && !!snapshot && snapshot.winner === null

  /* A pen fight decided: the pet cheers for you or sulks with you. */
  const penWinner = snapshot?.winner ?? null
  useEffect(() => {
    if (penWinner === null || seat === null || !snapshot) return
    petCue(penWinner === seat ? 'win' : 'lose', snapshot.players[penWinner]?.name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [penWinner])

  const opponents = members.filter((member) => !member.you)
  /* What each quiz was last started with, so "Play again" is one tap. */
  const quizOptions = useRef<Partial<Record<'trivia' | 'songquiz', unknown>>>({})
  const mafiaOptions = useRef<MafiaOptions | null>(null)
  const [mafiaStarting, setMafiaStarting] = useState(false)

  const end = screen === 'fightkaro' ? null : penRunning ? (
            <EndGameButton
              key={`pen-${snapshot.epoch}`}
              label="Pen fight"
              connected={connected}
              allowed={seat !== null}
              onEnd={async () => {
                return send('game:end')
              }}
            />
          ) : party.party && partyRunning ? (
            <EndGameButton
              key={`party-${party.party!.session ?? party.party!.game}`}
              label={party.party!.label}
              connected={connected}
              allowed={
                !!selfId &&
                /* Anyone playing can end it. */
                !!partyView?.players?.some((player) => player.id === selfId)
              }
              onEnd={() => party.party?.game === 'geo'
                ? party.act('end', { token: (party.party.view as GeoView).token, round: (party.party.view as GeoView).round, attempt: (party.party.view as GeoView).attempt }, 5000)
                : party.act('end')}
            />
          ) : null
  /* These draw edge to edge and manage their own scrolling. */
  const fills = screen === 'picker' || screen === 'penfight' || (screen === 'fightkaro' && fighting) || party.party?.game === screen

  return (
    <div className={cn('stage', (screen === 'picker' || (screen === 'mafia' && party.party?.game === 'mafia')) && 'bottom-0')} style={{ paddingRight: `${insetRight}rem` }}>
      <GameChrome value={{ onBack: () => setScreen('picker'), end }}>
      {!connected && <p role="status" className="shrink-0 bg-chalk px-4 py-2 text-center font-semibold text-void">Reconnecting</p>}
      {/* Marked so the page's smooth scrolling hands the wheel to this panel. */}
      <div data-lenis-prevent className={cn('min-h-0 flex-1', fills ? 'overflow-hidden' : 'fade-end overflow-y-auto')}>
        {screen === 'picker' && (
          <GamePicker
            live={partyRunning ? party.party!.game : null}
            liveLabel={partyRunning ? party.party!.label : null}
            liveBy={partyRunning ? party.party!.startedBy.name : null}
            members={members}
            onPick={setScreen}
          />
        )}

        {screen === 'fightkaro' && (fighting ? <FightKaroStage roomId={roomId} /> : (
          <Lobby
            game="fightkaro"
            lead="Sansad Showdown. Pick your politician and settle it in the ring, against the computer or somebody here."
            players={members}
            ready
            label="Step into the ring"
            note="It’s satire, with big cartoon punches. Your music pauses while you fight."
            onStart={() => setFighting(true)}
          />
        ))}

        {screen === 'geo' && <Suspense fallback={<CovenLoader mood="game" />}>
          {party.party?.game === 'geo' ? <GeoTable
            key={party.party.session}
            party={party.party as PartyState<GeoView>}
            selfId={selfId}
            act={(action, payload) => party.act(action, payload, 5000)}
            onJoin={() => void party.join()}
            presentIds={members.map(m => m.id)}
            onLeave={() => { void party.dismiss(); setScreen('picker') }}
            starting={geoStarting}
            onRematch={() => {
              const view = party.party!.view as GeoView
              return startGeo({ ...view.options, opponent: view.options.mode === 'duel' ? view.players.find(p => p.id !== selfId)?.id : undefined })
            }}
            error={party.error}
          /> : party.party && partyRunning ? <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} /> :
            <GeoSetup people={members} selfId={selfId} starting={geoStarting} onStart={options => void startGeo(options)} error={party.error} />}
        </Suspense>}

        {screen === 'mafia' &&
          (party.party?.game === 'mafia' ? (
            <MafiaTable
              key={(party.party.view as MafiaView).game}
              party={party.party as PartyState<MafiaView>}
              selfId={selfId}
              act={(action, payload) => party.act(action, payload, 5000)}
              call={call}
              people={members}
              onLeave={() => {
                void party.dismiss()
                setScreen('picker')
              }}
              onPlayAgain={() => {
                /* Whoever deals again — not only whoever set the game up: the last game's own terms, rolled and dealt afresh. */
                const last = mafiaOptions.current ?? (party.party?.view as { options?: MafiaOptions } | undefined)?.options
                if (last) void party.start('mafia', { ...last, rematch: true })
              }}
              onJoin={() => void party.join()}
              error={party.error}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : (
            <MafiaSetup
              players={members}
              error={party.error}
              starting={mafiaStarting}
              onStart={async (options) => {
                mafiaOptions.current = options
                setMafiaStarting(true)
                try {
                  await party.start('mafia', options)
                } finally {
                  setMafiaStarting(false)
                }
              }}
            />
          ))}

        {screen === 'truthdare' &&
          (party.party?.game === 'truthdare' ? (
            <TruthDareTable
              view={party.party.view as TruthDareView}
              selfId={selfId}
              error={party.error}
              act={(action, payload) => void party.act(action, payload)}
              onLeaveTable={() => {
                void party.dismiss()
                setScreen('picker')
              }}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : (
            <TruthDareSetup
              players={members}
              error={party.error}
              onStart={(options) => void party.start('truthdare', options)}
            />
          ))}

        {screen === 'draw' &&
          (party.party?.game === 'draw' ? (
            <DrawTable
              roomId={roomId}
              party={party.party as PartyState<DrawView>}
              selfId={selfId}
              error={party.error}
              act={(action, payload) => party.act(action, payload, 5000)}
              onLeaveTable={() => {
                void party.dismiss()
                setScreen('picker')
              }}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : (
            <DrawSetup players={members} error={party.error} onStart={(options) => party.start('draw', options)} />
          ))}

        {screen === 'wordle' &&
          (party.party?.game === 'wordle' ? (
            <WordleTable
              party={party.party as PartyState<WordleView>}
              selfId={selfId}
              error={party.error}
              act={(action, payload) => party.act(action, payload, 8000)}
              onJoin={() => void party.join()}
              onRematch={() => {
                const view = party.party!.view as WordleView
                void party.start('wordle', { rounds: view.rounds, roundSeconds: view.roundSeconds })
              }}
              onLeaveTable={() => {
                void party.dismiss()
                setScreen('picker')
              }}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : (
            <WordleSetup players={members} error={party.error} onStart={(options) => void party.start('wordle', options)} />
          ))}

        {screen === 'knowme' &&
          (party.party?.game === 'knowme' ? (
            <KnowMeTable
              party={party.party as PartyState<KnowMeView>}
              selfId={selfId}
              error={party.error}
              act={(action, payload) => void party.act(action, payload)}
              onLeaveTable={() => {
                void party.dismiss()
                setScreen('picker')
              }}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : (
            <KnowMeSetup players={members} error={party.error} onStart={(options) => void party.start('knowme', options)} />
          ))}

        {(screen === 'trivia' || screen === 'songquiz') &&
          (party.party?.game === screen ? (
            <QuizTable
              party={party.party as PartyState<QuizView>}
              selfId={selfId}
              error={party.error}
              act={(action, payload) => void party.act(action, payload)}
              onJoin={() => void party.join()}
              onLeaveTable={() => {
                void party.dismiss()
                setScreen('picker')
              }}
              onPlayAgain={quizOptions.current[screen] ? () => void party.start(screen, quizOptions.current[screen]) : undefined}
            />
          ) : party.party && partyRunning ? (
            <Busy label={party.party.label} onOpen={() => setScreen(party.party!.game as GameId)} />
          ) : screen === 'trivia' ? (
            <TriviaSetup
              players={members}
              error={party.error}
              onStart={(options) => {
                quizOptions.current.trivia = options
                void party.start('trivia', options)
              }}
            />
          ) : (
            <SongQuizSetup
              players={members}
              error={party.error}
              starting={songQuizStarting}
              onStart={async (options) => {
                quizOptions.current.songquiz = options
                setSongQuizStarting(true)
                try {
                  await party.start('songquiz', options)
                } finally {
                  setSongQuizStarting(false)
                }
              }}
            />
          ))}

        {screen === 'penfight' && <Suspense fallback={<CovenLoader mood="game" />}>
          <PenFightGame snapshot={snapshot} selfId={selfId} opponents={opponents} connected={connected} error={penError} send={send} members={members} />
        </Suspense>}
      </div>
      </GameChrome>
    </div>
  )
}

/** Another party game is already on — one table per room. */
function Busy({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <div className="sheet @container flex h-full max-w-none flex-col items-center justify-center text-center">
      <Poster as="h2" text={`${label} is on`} most={7} />
      <p className="mt-4 max-w-[42ch] text-[1.1rem] text-mist">A space plays one game at a time. Join that one, or end it first.</p>
      <button type="button" onClick={onOpen} className="btn btn-main btn-big mt-7">Go to {label}</button>
    </div>
  )
}
