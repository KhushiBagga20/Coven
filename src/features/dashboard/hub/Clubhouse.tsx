import { useCallback, useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, NearestFilter, RepeatWrapping, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three'

import { pawn } from '@/features/avatar/parts/Clothes'
import { toon } from '@/features/avatar/parts/materials'
import { ball, drum, pebble, turned } from '@/features/avatar/parts/shapes'
import { Prop } from '@/features/avatar/Cast'
import { Folk, Lamp, type EmoteCue } from '@/features/avatar/Folk'
import type { Avatar } from '@/features/avatar/options'
import { SEAT } from '@/features/avatar/rig'
import { forgetAnchor, onWave, publishAnchor } from '@/features/fun/anchors'
import type { PointerTilt } from '@/hooks/usePointerTilt'
import { plates } from './plates'
import type { RoomTheme } from './themes'

export type Sitter = { id: string; avatar: Avatar }

const TABLE_Z = 0.85
/** Where each person sits: turns round the far side of the table, middle first. */
const PLACES: number[][] = [[], [0], [-0.42, 0.42], [-0.86, 0, 0.86], [-1.16, -0.4, 0.4, 1.16], [-1.3, -0.68, 0, 0.68, 1.3]]

const placeOf = (angle: number): [number, number] => [Math.sin(angle) * 1.95, TABLE_Z - Math.cos(angle) * 1.4]

/** The crown of a seated head. */
const CROWN = 1.56

/** Just over whatever is on somebody's head: a witch hat needs more room than a crop. */
function tagHeight({ hat, hair }: Avatar) {
  if (hat !== 0) return [0, 2.2, 1.86, 1.96, 2.02, 2.1, 2.0, 1.86, 1.94][hat] ?? 2.1
  return [1.64, 1.7, 1.7, 1.78, 2.0, 1.88, 1.7, 1.86, 1.88, 1.7, 1.94][hair] ?? 1.8
}

const shade = turned([[0.62, -0.02], [0.6, 0.06], [0.5, 0.26], [0.3, 0.42], [0.08, 0.48], [0.05, 0.6]])
const leg = turned([[0, 0], [0.5, 0], [0.52, 0.05], [0.3, 0.12], [0.14, 0.24], [0.12, 0.5], [0.24, 0.62], [0, 0.63]])
const beam = turned([[0.56, 0], [1.35, -2.45]])
const mug = turned([[0, 0], [0.075, 0], [0.085, 0.02], [0.085, 0.16], [0.072, 0.16], [0.07, 0.03], [0, 0.03]])

function SitterAt({ sitter, angle, colour, still, look }: { sitter: Sitter; angle: number; colour: string; still: boolean; look: () => { x: number; y: number } }) {
  const [x, z] = placeOf(angle)
  const [cue, setCue] = useState<EmoteCue | null>(null)
  const { id, avatar } = sitter
  useEffect(() => onWave((who, move) => who === id && setCue({ id: move ?? avatar.emote, key: Date.now() })), [id, avatar.emote])
  useEffect(() => () => forgetAnchor(id), [id])
  const points = useMemo(() => ({ head: new Vector3(), foot: new Vector3(), tag: new Vector3() }), [])

  /*
   * Where this person is on screen: for the effects that rise from a head or
   * fly at one, and for their name tag. Three projections, not a render.
   */
  useFrame(({ camera, size }) => {
    const { head, foot, tag } = points
    head.set(x, CROWN, z).project(camera)
    foot.set(x, 0, z).project(camera)
    tag.set(x, tagHeight(avatar), z).project(camera)
    const px = ((head.x + 1) / 2) * size.width
    const y = (value: number) => ((1 - value) / 2) * size.height
    publishAnchor(id, size.left + px, size.top + y(head.y), y(foot.y) - y(head.y))
    const plate = plates.get(id)
    if (plate) plate.style.transform = `translate(${px.toFixed(1)}px, ${Math.max(84, y(tag.y)).toFixed(1)}px) translate(-50%, -100%)`
  })

  return (
    <group position={[x, 0, z]} rotation={[0, -angle * 0.42, 0]}>
      <group dispose={null}>
        <mesh geometry={drum} material={toon(colour)} position={[0, SEAT / 2, -0.06]} scale={[0.31, SEAT, 0.31]} castShadow />
        <mesh geometry={drum} material={toon('#f6efdc')} position={[0, SEAT * 0.5, -0.06]} scale={[0.318, 0.05, 0.318]} />
      </group>
      <group onClick={() => setCue({ id: avatar.emote, key: Date.now() })}>
        <Folk avatar={avatar} seated cue={cue} still={still} look={look} />
      </group>
    </group>
  )
}

function floorTexture([a, b]: [string, string]) {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 2
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = a
  ctx.fillRect(0, 0, 2, 2)
  ctx.fillStyle = b
  ctx.fillRect(0, 0, 1, 1)
  ctx.fillRect(1, 1, 1, 1)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = NearestFilter
  texture.repeat.set(30, 20)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 16
  return texture
}

function Furniture({ theme, lamp }: { theme: RoomTheme; lamp: boolean }) {
  const floor = useMemo(() => floorTexture(theme.floor), [theme.floor])
  useEffect(() => () => floor.dispose(), [floor])
  return (
    <group dispose={null}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 12.5]}>
        <planeGeometry args={[60, 40]} />
        <meshBasicMaterial map={floor} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <planeGeometry args={[40, 16]} />
        <shadowMaterial color="#14183c" opacity={0.42} />
      </mesh>

      {/* The table. */}
      <group position={[0, 0, TABLE_Z]}>
        <mesh geometry={leg} material={toon(theme.rim, { inside: true })} castShadow />
        <mesh geometry={drum} material={toon(theme.rim)} position={[0, 0.645, 0]} scale={[1.5, 0.1, 1.12]} castShadow />
        <mesh geometry={drum} material={toon(theme.table)} position={[0, 0.7, 0]} scale={[1.5, 0.03, 1.12]} receiveShadow />
        {/* What the evening has left on it. */}
        {([[-0.5, 0.38, 0.25], [-0.34, 0.47, -0.12]] as const).map(([x, z, turn]) => (
          <mesh key={x} material={toon('#fcf8ec')} position={[x, 0.722, z]} rotation={[0, turn, 0]} castShadow><boxGeometry args={[0.2, 0.008, 0.29]} /></mesh>
        ))}
        <mesh geometry={mug} material={toon(theme.lamp, { inside: true })} position={[0.92, 0.715, 0.16]} castShadow />
        <mesh geometry={mug} material={toon(theme.seats[0], { inside: true })} position={[-1.0, 0.715, 0.02]} castShadow />
        {[0, 1, 2].map((i) => <mesh key={i} geometry={drum} material={toon(theme.seats[i % 2]!)} position={[0.3 + i * 0.006, 0.735 + i * 0.042, 0.52]} scale={[0.1, 0.038, 0.1]} castShadow />)}
        <group position={[0.56, 0.79, 0.62]} rotation={[0, 0.5, 0]}>
          <mesh material={toon('#fcf8ec')} castShadow><boxGeometry args={[0.15, 0.15, 0.15]} /></mesh>
          {([[0, 0.076, 0], [0.076, 0.035, 0.035], [0.076, -0.035, -0.035], [0.035, 0.035, 0.076], [0, 0, 0.076], [-0.035, -0.035, 0.076]] as const).map(([x, y, z], i) => <mesh key={i} geometry={pebble} material={toon('#232755')} position={[x, y, z]} scale={0.014} />)}
        </group>
        <mesh geometry={pawn} material={toon(theme.props[0])} position={[0.02, 0.715, 0.78]} scale={0.3} castShadow />
      </group>

      {/* The lamp, and what it lights. */}
      <group position={[0, 2.95, TABLE_Z - 0.35]} visible={lamp}>
        <mesh geometry={shade} material={toon(theme.lamp, { inside: true })} />
        <mesh geometry={drum} material={toon('#171c44')} position={[0, 2.1, 0]} scale={[0.018, 3.1, 0.018]} />
        <mesh geometry={ball} material={toon('#fffaf0')} position={[0, 0.02, 0]} scale={0.15} />
        <mesh geometry={beam}>
          <meshBasicMaterial color={theme.lamp} transparent opacity={0.1} depthWrite={false} side={DoubleSide} />
        </mesh>
      </group>

      <Prop shape="rook" colour={theme.props[0]} at={[-3.15, 0, -2.6]} scale={1.75} />
      <Prop shape="queen" colour={theme.props[1]} at={[3.9, 0, -1.9]} scale={1.6} />
      <Prop shape="pawn" colour={theme.seats[1]} at={[3.0, 0, -1.1]} scale={1.05} />
    </group>
  )
}

/**
 * Frames the table and everybody at it, as large as fits between the controls.
 * `clear` is how many pixels the controls take from each side.
 */
function Seatbelt({ count, clear, tilt, still }: { count: number; clear: number; tilt: PointerTilt; still: boolean }) {
  const { camera, size } = useThree()
  const rest = useMemo(() => new Vector3(), [])
  /* On a tall screen the top belongs to the room's name and its controls, so
     everyone sits a little lower. */
  const aim = size.height > size.width * 1.3 ? 1.5 : 1.12
  useEffect(() => {
    const lens = camera as PerspectiveCamera
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const room = Math.max(200, size.width - clear * 2) / size.height
    const wide = Math.max(3.1, Math.sin(PLACES[count]?.at(-1) ?? 0) * 3.9 + 1.5)
    rest.set(0, 1.95, Math.max(2.75 / 2 / half, wide / 2 / (half * room)) + 0.4)
    lens.position.copy(rest)
    lens.lookAt(0, aim, 0)
    lens.updateProjectionMatrix()
  }, [camera, size.width, size.height, count, clear, rest, aim])
  useFrame(() => {
    if (still) return
    camera.position.set(tilt.x.get() * 0.22, rest.y - tilt.y.get() * 0.1, rest.z)
    camera.lookAt(0, aim, 0)
  })
  return null
}

export default function Clubhouse({ sitters, theme, tilt, still, clear, lamp = true }: { sitters: Sitter[]; theme: RoomTheme; tilt: PointerTilt; still: boolean; clear: number; lamp?: boolean }) {
  const look = useCallback(() => ({ x: tilt.x.get(), y: tilt.y.get() }), [tilt])
  const places = PLACES[Math.min(sitters.length, PLACES.length - 1)]!
  return (
    <Canvas flat shadows="basic" dpr={[1, 1.75]} camera={{ fov: 27 }} gl={{ alpha: true, antialias: true }} frameloop={still ? 'demand' : 'always'} style={{ background: 'transparent' }}>
      <Seatbelt count={places.length} clear={clear} tilt={tilt} still={still} />
      <Lamp shadow reach={5} />
      <Furniture theme={theme} lamp={lamp} />
      {sitters.slice(0, places.length).map((sitter, i) => (
        <SitterAt key={sitter.id} sitter={sitter} angle={places[i]!} colour={theme.seats[i % 2]!} still={still} look={look} />
      ))}
    </Canvas>
  )
}
