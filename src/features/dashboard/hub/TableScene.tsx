import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { BoxGeometry, Vector3, type Group, type PerspectiveCamera } from 'three'

import { ball, bead, drum, turned, wire } from '@/features/avatar/figure/forms'
import { Folk, type EmoteCue } from '@/features/avatar/Folk'
import type { Avatar } from '@/features/avatar/options'
import { SEAT } from '@/features/avatar/rig'
import { forgetAnchor, onWave, publishAnchor } from '@/features/fun/anchors'
import { INKS } from '@/features/print/inks'
import { flat, ink, printScene } from '@/features/print/shader'
import type { PointerTilt } from '@/hooks/usePointerTilt'
import { plates } from './plates'
import type { RoomTheme } from './themes'

export type Sitter = { id: string; avatar: Avatar }

const TOP = 0.76
const RADIUS = 1.42

/**
 * Where people sit, as turns round the table from the far side. The first
 * seat faces you across it; the rest fill in on both sides, in profile, which
 * is where these figures look best.
 */
const SEATS: number[][] = [[], [0], [-0.62, 0.62], [0, -1.25, 1.25], [-0.52, 0.52, -1.5, 1.5], [0, -0.92, 0.92, -1.78, 1.78], [0, -0.85, 0.85, -1.62, 1.62, Math.PI]]
export const MAX_SEATS = SEATS.length - 1

const placeOf = (angle: number): [number, number] => [Math.sin(angle) * (RADIUS + 0.36), -Math.cos(angle) * (RADIUS + 0.36)]

const CROWN = 1.34
function tagHeight({ hat, hair }: Avatar) {
  if (hat !== 0) return [0, 1.78, 1.5, 1.6, 1.5, 1.66, 1.56, 1.5, 1.56][hat] ?? 1.6
  return [1.4, 1.42, 1.42, 1.46, 1.58, 1.52, 1.42, 1.46, 1.54, 1.42, 1.5][hair] ?? 1.46
}

const mug = turned([[0, 0], [0.058, 0], [0.06, 0.02], [0.06, 0.13], [0.05, 0.13], [0.048, 0.03], [0, 0.03]])
const stem = turned([[0.5, 0], [0.52, 0.03], [0.2, 0.08], [0.09, 0.2], [0.09, TOP - 0.06], [0, TOP - 0.05]])
const box = new BoxGeometry(1, 1, 1)

function Seated({ sitter, angle, theme, still, look }: { sitter: Sitter; angle: number; theme: RoomTheme; still: boolean; look: () => { x: number; y: number } }) {
  const [x, z] = placeOf(angle)
  const [cue, setCue] = useState<EmoteCue | null>(null)
  const { id, avatar } = sitter
  useEffect(() => onWave((who, move) => who === id && setCue({ id: move ?? avatar.emote, key: Date.now() })), [id, avatar.emote])
  useEffect(() => () => forgetAnchor(id), [id])
  const points = useMemo(() => ({ head: new Vector3(), foot: new Vector3(), tag: new Vector3() }), [])

  /* Where this person is on screen, for their name and for things thrown at them. */
  useFrame(({ camera, size }) => {
    const { head, foot, tag } = points
    head.set(x, CROWN, z).project(camera)
    foot.set(x, 0, z).project(camera)
    tag.set(x, tagHeight(avatar) + 0.08, z).project(camera)
    const px = ((head.x + 1) / 2) * size.width
    const y = (value: number) => ((1 - value) / 2) * size.height
    publishAnchor(id, size.left + px, size.top + y(head.y), y(foot.y) - y(head.y))
    const plate = plates.get(id)
    if (plate) plate.style.transform = `translate(${Math.round(px)}px, ${Math.round(Math.max(40, y(tag.y)))}px) translate(-50%, -100%)`
  })

  return (
    <group position={[x, 0, z]} rotation={[0, -angle, 0]}>
      <group dispose={null}>
        <mesh geometry={drum} material={ink(theme.seat, { contour: 1.6 })} position={[0, SEAT - 0.025, -0.02]} scale={[0.2, 0.05, 0.2]} />
        <mesh geometry={drum} material={ink(theme.seat)} position={[0, SEAT / 2, -0.02]} scale={[0.035, SEAT, 0.035]} />
        <mesh geometry={drum} material={ink(theme.seat)} position={[0, 0.015, -0.02]} scale={[0.16, 0.03, 0.16]} />
      </group>
      <group onClick={() => setCue({ id: avatar.emote, key: Date.now() })}>
        <Folk avatar={avatar} seated cue={cue} still={still} look={Math.abs(angle) < 0.7 ? look : undefined} />
      </group>
    </group>
  )
}

/** What an evening leaves on a table. */
function Things({ theme }: { theme: RoomTheme }) {
  const thing = ink(theme.things, { contour: 1.4 })
  const coffee = flat(INKS.ink)
  return (
    <group position={[0, TOP + 0.002, 0]} dispose={null}>
      {([[-0.62, -0.35, 0.6], [0.72, -0.12, -0.5], [-0.3, 0.72, 2.2]] as const).map(([x, z, turn]) => (
        <group key={x} position={[x, 0, z]} rotation={[0, turn, 0]}>
          <mesh geometry={mug} material={ink(theme.things, { contour: 1.4, inside: true })} />
          <mesh geometry={drum} material={coffee} position={[0, 0.112, 0]} scale={[0.048, 0.002, 0.048]} />
          <mesh geometry={wire} material={thing} position={[0.072, 0.068, 0]} scale={[0.032, 0.038, 0.06]} />
        </group>
      ))}
      <group position={[-0.1, 0.012, 0.12]} rotation={[0, 0.7, 0]}>
        <mesh geometry={drum} material={thing} rotation={[0, 0, Math.PI / 2]} scale={[0.012, 0.36, 0.012]} />
        <mesh geometry={ball} material={coffee} position={[0.19, 0, 0]} scale={[0.02, 0.01, 0.01]} />
      </group>
      {([[0.3, 0.42, 0.3], [0.42, 0.36, 0.1], [0.36, 0.5, -0.22]] as const).map(([x, z, turn], i) => <mesh key={i} geometry={box} material={ink(INKS.card, { contour: 1.4 })} position={[x, 0.004 + i * 0.006, z]} rotation={[0, turn, 0]} scale={[0.15, 0.005, 0.22]} />)}
      <group position={[0.02, 0.05, -0.5]} rotation={[0, 0.5, 0]}>
        <mesh geometry={box} material={ink(INKS.red)} scale={0.1} />
        {([[0, 0.051, 0], [-0.028, 0.051, -0.028], [0.028, 0.051, 0.028], [0.051, 0.02, 0.02], [0.051, -0.02, -0.02], [0, 0, 0.051]] as const).map(([x, y, z], i) => <mesh key={i} geometry={bead} material={flat(INKS.card)} position={[x, y, z]} scale={0.011} />)}
      </group>
    </group>
  )
}

function View({ theme, sitters, seats, clear, tilt, still, look }: { theme: RoomTheme; sitters: Sitter[]; seats: number[]; clear: number; tilt: PointerTilt; still: boolean; look: () => { x: number; y: number } }) {
  const { camera, size } = useThree()
  const ground = useRef<Group>(null)
  const cast = useRef<Group>(null)
  const rest = useMemo(() => ({ at: new Vector3(), aim: new Vector3(0, 0.62, 0.1) }), [])
  /* With nobody on the near side there is spare floor there, so look higher and give the hats the room. */
  const near = seats.some((angle) => Math.abs(angle) > 2.2)

  useEffect(() => {
    const lens = camera as PerspectiveCamera
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const aspect = Math.max(240, size.width - clear * 2) / size.height
    /* Wide enough for elbows, tall enough for hats, whichever is the tighter fit. */
    const far = Math.max((near ? 3.35 : 3.3) / 2 / half, (aspect < 0.8 ? 3.55 : 4.7) / 2 / (half * aspect))
    const pitch = aspect < 0.8 ? 0.74 : 0.6
    rest.aim.y = near ? 0.64 : 0.86
    rest.at.set(0, rest.aim.y + Math.sin(pitch) * far, 0.1 + Math.cos(pitch) * far)
    lens.position.copy(rest.at)
    lens.lookAt(rest.aim)
    lens.updateProjectionMatrix()
  }, [camera, size.width, size.height, clear, near, rest])

  useFrame(({ gl, scene }) => {
    if (!ground.current || !cast.current) return
    if (!still) {
      camera.position.set(rest.at.x + tilt.x.get() * 0.28, rest.at.y - tilt.y.get() * 0.14, rest.at.z)
      camera.lookAt(rest.aim)
    }
    printScene(gl, scene, camera, ground.current, cast.current, theme.shadow)
  }, 1)

  return (
    <>
      <group ref={ground} />
      <group ref={cast}>
        <group dispose={null}>
          <mesh geometry={stem} material={ink(theme.edge)} />
          <mesh geometry={drum} material={ink(theme.edge, { edge: -2 })} position={[0, TOP - 0.035, 0]} scale={[RADIUS, 0.06, RADIUS]} />
          <mesh geometry={drum} material={flat(theme.table)} position={[0, TOP - 0.004, 0]} scale={[RADIUS, 0.008, RADIUS]} />
        </group>
        <Things theme={theme} />
        {sitters.slice(0, seats.length).map((sitter, i) => <Seated key={sitter.id} sitter={sitter} angle={seats[i]!} theme={theme} still={still} look={look} />)}
      </group>
    </>
  )
}

/** Everyone round the table, seen from just above, the way you'd draw it. */
export default function TableScene({ sitters, theme, tilt, still, clear = 0 }: { sitters: Sitter[]; theme: RoomTheme; tilt: PointerTilt; still: boolean; clear?: number }) {
  const look = useCallback(() => ({ x: tilt.x.get(), y: tilt.y.get() }), [tilt])
  const seats = SEATS[Math.min(sitters.length, MAX_SEATS)]!
  return (
    <Canvas flat dpr={[1, 2]} camera={{ fov: 22 }} gl={{ alpha: true, antialias: true }} frameloop={still ? 'demand' : 'always'} style={{ background: 'transparent' }}>
      <View theme={theme} sitters={sitters} seats={seats} clear={clear} tilt={tilt} still={still} look={look} />
    </Canvas>
  )
}
