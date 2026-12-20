import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'

import { hashOf, paletteOf, encodeAvatar } from './codec'
import { ACCESSORIES, BOTTOMS, OUTERWEAR, SHOES, TOPS, type Avatar } from './options'
import { Accessory, outerSleeve, Outer, Top, topMaterial, Waist } from './parts/Clothes'
import { Head } from './parts/Head'
import { cloth, partner, toon } from './parts/materials'
import { ball, cuffArm, foreArm, pebble, shin, sleeve, thigh, upperArm, drum } from './parts/shapes'
import { EMOTE_SECONDS, jointsAt, type Joints } from './rig'

/** One play of an emote. A new `key` starts it, even if it is the same one again. */
export type EmoteCue = { id: number; key: number }

const UPPER = 0.2
const THIGH = 0.225

type Limbs = Record<'armL' | 'armR' | 'elbowL' | 'elbowR' | 'legL' | 'legR' | 'kneeL' | 'kneeR', Group | null>

function Arm({ side, avatar, limbs }: { side: 1 | -1; avatar: Avatar; limbs: Limbs }) {
  const colours = paletteOf(avatar)
  const top = TOPS[avatar.top] ?? 'Tee'
  const outer = outerSleeve(OUTERWEAR[avatar.outer] ?? 'Nothing', colours.outer)
  const cloth = outer ?? topMaterial(top, colours.top, true)
  const long = outer !== null || !(top === 'Tee' || top === 'Spotted shirt')
  const skin = toon(colours.skin)
  const name = side === 1 ? 'R' : 'L'
  return (
    <group position={[side * 0.152, 0.365, 0]} ref={(node) => void (limbs[`arm${name}`] = node)}>
      <mesh geometry={upperArm} material={skin} position={[0, -UPPER / 2, 0]} />
      <mesh geometry={sleeve} material={cloth} position={[0, -UPPER / 2 + 0.012, 0]} castShadow />
      <group position={[0, -UPPER, 0]} ref={(node) => void (limbs[`elbow${name}`] = node)}>
        <mesh geometry={foreArm} material={skin} position={[0, -0.085, 0]} castShadow />
        {long && <mesh geometry={cuffArm} material={cloth} position={[0, -0.072, 0]} castShadow />}
        <mesh geometry={ball} material={skin} position={[0, -0.2, 0]} scale={[0.062, 0.07, 0.056]} castShadow />
        <mesh geometry={pebble} material={skin} position={[-side * 0.048, -0.185, 0.024]} rotation={[0, 0, -side * 0.5]} scale={[0.023, 0.042, 0.024]} />
      </group>
    </group>
  )
}

function Shoe({ kind, colour }: { kind: string; colour: string }) {
  const main = toon(colour)
  const trim = toon(partner(colour))
  return (
    <group position={[0, -0.215, 0]}>
      {kind === 'Boots' && <mesh geometry={drum} material={main} position={[0, 0.06, -0.005]} scale={[0.083, 0.13, 0.083]} castShadow />}
      <mesh geometry={ball} material={main} position={[0, -0.02, 0.045]} scale={kind === 'Clogs' ? [0.098, 0.072, 0.15] : [0.09, 0.062, 0.14]} castShadow />
      {kind === 'Sneakers' && (
        <>
          <mesh geometry={ball} material={trim} position={[0, -0.046, 0.046]} scale={[0.095, 0.028, 0.146]} />
          <mesh geometry={pebble} material={trim} position={[0, 0.026, 0.085]} rotation={[0.5, 0, 0]} scale={[0.045, 0.012, 0.04]} />
        </>
      )}
      {kind === 'Boots' && <mesh geometry={ball} material={trim} position={[0, -0.052, 0.045]} scale={[0.096, 0.022, 0.146]} />}
      {kind === 'Clogs' && <mesh geometry={drum} material={toon('#c99a6a')} position={[0, -0.058, 0.035]} scale={[0.085, 0.03, 0.13]} />}
      {kind === 'Slippers' && <mesh geometry={pebble} material={trim} position={[0, 0.034, 0.12]} scale={0.036} />}
    </group>
  )
}

function Leg({ side, avatar, limbs }: { side: 1 | -1; avatar: Avatar; limbs: Limbs }) {
  const colours = paletteOf(avatar)
  const kind = BOTTOMS[avatar.bottom] ?? 'Trousers'
  const fabric = kind === 'Checkers' ? cloth('checker', colours.bottom, [4, 3]) : toon(colours.bottom)
  const skin = toon(colours.skin)
  const bare = kind === 'Shorts' || kind === 'Skirt'
  const name = side === 1 ? 'R' : 'L'
  return (
    <group position={[side * 0.092, -0.02, 0]} ref={(node) => void (limbs[`leg${name}`] = node)}>
      <mesh geometry={thigh} material={kind === 'Skirt' ? skin : fabric} position={[0, -0.1, 0]} castShadow />
      <group position={[0, -THIGH, 0]} ref={(node) => void (limbs[`knee${name}`] = node)}>
        <mesh geometry={shin} material={bare ? skin : fabric} position={[0, -0.085, 0]} scale={kind === 'Wide legs' ? [1.65, 1, 1.5] : bare ? [0.86, 1, 0.86] : 1} castShadow />
        {bare && <mesh geometry={drum} material={toon('#f8f0dd')} position={[0, -0.15, 0]} scale={[0.062, 0.07, 0.062]} />}
        <Shoe kind={SHOES[avatar.shoes] ?? 'Sneakers'} colour={colours.shoes} />
      </group>
    </group>
  )
}

/**
 * A COVEN character.
 *
 * Built from turned and rounded shapes, like something out of a box of playing
 * pieces, and posed by plain joint angles (`rig.ts`). There is no model to
 * download: the whole cast is code, so a change in the studio is a change here
 * on the next frame. Stands with its feet at y = 0 and is about 1.75 tall.
 */
export const Folk = memo(function Folk({
  avatar,
  seated = false,
  cue = null,
  still = false,
  look,
}: {
  avatar: Avatar
  /** Sitting on something SEAT high, rather than in the pose they chose. */
  seated?: boolean
  cue?: EmoteCue | null
  /** Hold the pose: reduced motion, or nobody can see it. */
  still?: boolean
  /** Where to glance, -1 to 1 on each axis. Read every frame, never a render. */
  look?: () => { x: number; y: number }
}) {
  const hips = useRef<Group>(null)
  const spine = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const limbs = useRef<Limbs>({} as Limbs).current
  const now = useRef<Joints | null>(null)
  const started = useRef<{ key: number; id: number; at: number } | null>(null)

  /* Everybody on their own clock, so a room never breathes in unison. */
  const offset = useMemo(() => (hashOf(encodeAvatar({ ...avatar, expression: 0, pose: 0, idle: 0, emote: 0 })) % 1000) / 37, [avatar])

  useEffect(() => {
    if (cue) started.current = { key: cue.key, id: cue.id, at: 0 }
  }, [cue])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1)
    const clock = still ? 0 : performance.now() / 1000 + offset
    const emote = started.current
    if (emote) {
      emote.at += delta
      if (emote.at > EMOTE_SECONDS) started.current = null
    }
    const goal = jointsAt({ pose: avatar.pose, idle: still ? 0 : avatar.idle, time: clock, seated, emote: still ? null : started.current })
    const j = now.current ?? { ...goal }
    if (now.current && !still) {
      for (const key of Object.keys(goal) as (keyof Joints)[]) j[key] = MathUtils.damp(j[key], goal[key], 11, delta)
    } else Object.assign(j, goal)
    now.current = j

    const gaze = still || !look ? null : look()
    hips.current?.position.setY(j.hipY)
    hips.current?.rotation.set(0, j.twist, j.lean)
    spine.current?.rotation.set(j.bow, 0, -j.lean * 0.4)
    head.current?.rotation.set(j.headX - (gaze?.y ?? 0) * 0.16, j.headY + (gaze?.x ?? 0) * 0.5, j.headZ)
    limbs.armL?.rotation.set(-j.fwdL, 0, -j.outL)
    limbs.armR?.rotation.set(-j.fwdR, 0, j.outR)
    limbs.elbowL?.rotation.set(-j.bendL, 0, j.inL)
    limbs.elbowR?.rotation.set(-j.bendR, 0, -j.inR)
    limbs.legL?.rotation.set(-j.thighL, 0, -j.splayL)
    limbs.legR?.rotation.set(-j.thighR, 0, j.splayR)
    limbs.kneeL?.rotation.set(j.kneeL, 0, j.fold)
    limbs.kneeR?.rotation.set(j.kneeR, 0, -j.fold)

    /* A blink every few seconds, sometimes two. */
    if (eyes.current) {
      const beat = clock % 4.3
      const shut = !still && (beat < 0.12 || (beat > 0.28 && beat < 0.38 && clock % 12.9 < 4.3))
      eyes.current.scale.y = MathUtils.damp(eyes.current.scale.y, shut ? 0.08 : 1, 34, delta)
      eyes.current.position.y = (1 - eyes.current.scale.y) * 0.012
    }
  })

  const colours = paletteOf(avatar)
  const sitting = seated || avatar.pose === 4
  return (
    <group dispose={null}>
      <group ref={hips} position={[0, 0.5, 0]}>
        <Waist kind={BOTTOMS[avatar.bottom] ?? 'Trousers'} colour={colours.bottom} sitting={sitting} />
        <Leg side={-1} avatar={avatar} limbs={limbs} />
        <Leg side={1} avatar={avatar} limbs={limbs} />
        <group ref={spine} position={[0, 0.03, 0]}>
          <Top kind={TOPS[avatar.top] ?? 'Tee'} colour={colours.top} />
          <Outer kind={OUTERWEAR[avatar.outer] ?? 'Nothing'} colour={colours.outer} />
          <Accessory kind={ACCESSORIES[avatar.accessory] ?? 'Nothing'} colour={colours.accessory} />
          <Arm side={-1} avatar={avatar} limbs={limbs} />
          <Arm side={1} avatar={avatar} limbs={limbs} />
          <mesh geometry={drum} material={toon(colours.skin)} position={[0, 0.455, 0]} scale={[0.07, 0.1, 0.07]} />
          <group ref={head} position={[0, 0.47, 0]}>
            <group position={[0, 0.28, 0.02]}>
              <Head avatar={avatar} eyes={eyes} />
            </group>
          </group>
        </group>
      </group>
    </group>
  )
})

/**
 * The lamp everything stands under. Warm key from the upper left, cool fill,
 * so shade falls to the lower right in every scene and every illustration.
 */
export function Lamp({ shadow = false, reach = 4 }: { shadow?: boolean; reach?: number }) {
  return (
    <>
      <ambientLight intensity={1.72} color="#c9cffa" />
      <directionalLight
        position={[-3.4, 5.2, 4.2]}
        intensity={1.95}
        color="#fff3d6"
        castShadow={shadow}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-bias={-0.0008}
      />
    </>
  )
}
