import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils } from 'three'

import { encodeAvatar, hashOf } from './codec'
import { buildFigure } from './figure/figure'
import type { Avatar } from './options'
import { EMOTE_SECONDS, jointsAt, type Joints } from './rig'

/** One play of an emote. A new `key` starts it, even if it is the same one again. */
export type EmoteCue = { id: number; key: number }

/**
 * A figure, alive: posed every frame and eased toward wherever it is going.
 *
 * It is rebuilt only when what it looks like changes. Everything else (pose,
 * glance, blink, emote) is numbers on joints.
 */
export const Folk = memo(function Folk({ avatar, seated = false, cue = null, still = false, look }: {
  avatar: Avatar
  seated?: boolean
  cue?: EmoteCue | null
  /** Hold the pose: reduced motion, or nobody can see it. */
  still?: boolean
  /** Where to glance, -1 to 1 on each axis. Read every frame, never a render. */
  look?: () => { x: number; y: number }
}) {
  /* Keyed by what can be seen, so a new object with the same clothes is not a new person. */
  const code = encodeAvatar({ ...avatar, pose: 0, idle: 0, emote: 0 })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const figure = useMemo(() => buildFigure(avatar, { seated }), [code, seated])
  useEffect(() => () => figure.dispose(), [figure])

  const now = useRef<Joints | null>(null)
  const playing = useRef<{ id: number; at: number } | null>(null)
  const seen = useRef<number | null>(null)
  const offset = useMemo(() => (hashOf(code) % 1000) / 37, [code])

  useEffect(() => {
    if (cue && cue.key !== seen.current) {
      seen.current = cue.key
      playing.current = { id: cue.id, at: 0 }
    }
  }, [cue])

  useFrame((_, raw) => {
    const delta = Math.min(raw, 0.05)
    const clock = still ? 0 : performance.now() / 1000 + offset
    if (playing.current) {
      playing.current.at += delta
      if (playing.current.at > EMOTE_SECONDS) playing.current = null
    }
    const goal = jointsAt({ pose: avatar.pose, idle: still ? 0 : avatar.idle, time: clock, seated, emote: still ? null : playing.current })
    if (!still && look) {
      const gaze = look()
      goal.headY += gaze.x * 0.42
      goal.headX += gaze.y * 0.12
    }
    const j = now.current
    if (!j || still) now.current = goal
    else for (const key of Object.keys(goal) as (keyof Joints)[]) j[key] = MathUtils.damp(j[key], goal[key], 8, delta)
    figure.pose(now.current!)

    const beat = clock % 4.7
    figure.blink(still ? 1 : beat < 0.16 ? Math.abs(beat - 0.08) / 0.08 : 1)
  })

  return <primitive object={figure.object} dispose={null} />
})
