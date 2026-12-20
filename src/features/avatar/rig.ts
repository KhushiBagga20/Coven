import { EMOTES } from './options'

/**
 * How a figure stands and moves: joint angles as plain numbers.
 *
 * Poses are targets, idles and emotes are offsets over time, and the figure
 * eases toward whatever the sum is. Nothing here knows about three.js.
 */
export type Joints = {
  /** Height of the hips. Standing is STAND. */
  hipY: number
  lean: number
  twist: number
  bow: number
  headX: number
  headY: number
  headZ: number
  /** Arms: out to the side, forward, and the bend at the elbow. Left, then right. */
  outL: number
  outR: number
  fwdL: number
  fwdR: number
  bendL: number
  bendR: number
  /** Forearm swung across the body. */
  inL: number
  inR: number
  thighL: number
  thighR: number
  splayL: number
  splayR: number
  kneeL: number
  kneeR: number
}

export const STAND = 0.9
/** How high a seat is. */
export const SEAT = 0.46

const REST: Joints = {
  hipY: STAND, lean: 0, twist: 0, bow: 0, headX: 0, headY: 0, headZ: 0,
  outL: 0.13, outR: 0.13, fwdL: 0.02, fwdR: 0.02, bendL: 0.16, bendR: 0.16, inL: 0, inR: 0,
  thighL: 0, thighR: 0, splayL: 0.04, splayR: 0.04, kneeL: 0, kneeR: 0,
}

const POSE_TARGETS: Partial<Joints>[] = [
  {},
  { outL: 0.86, outR: 0.86, bendL: 0.2, bendR: 0.2, inL: 1.7, inR: 1.7, fwdL: -0.2, fwdR: -0.2, splayL: 0.09, splayR: 0.09 },
  { outR: 0.1, fwdR: 0.62, bendR: 2.05, inR: 0.3, outL: 0.06, fwdL: 0.42, bendL: 1.2, inL: 0.95, headX: 0.05, headZ: -0.07 },
  { outL: 0.16, outR: 0.16, fwdL: 0.5, fwdR: 0.42, bendL: 1.25, bendR: 1.15, inL: 1.15, inR: 1.15, splayL: 0.08, splayR: 0.08, headX: -0.04 },
  { lean: 0.07, outL: 0.1, outR: 0.8, inR: 1.6, bendR: 0.2, fwdR: -0.15, thighL: 0.12, kneeL: 0.2, splayL: 0.12, splayR: 0.02, headZ: 0.08 },
]

const SEATED: Partial<Joints> = {
  hipY: SEAT + 0.09, lean: 0, thighL: 1.5, thighR: 1.5, splayL: 0.12, splayR: 0.12, kneeL: 1.5, kneeR: 1.5,
}

export const EMOTE_SECONDS = 2.6

/** 0 → 1 → 0 across an emote, smooth at both ends. */
function swell(p: number) {
  const k = Math.max(0, Math.min(1, p * 5, (1 - p) * 5))
  return k * k * (3 - 2 * k)
}

export function jointsAt({ pose, idle, time, seated = false, emote }: {
  pose: number
  idle: number
  time: number
  seated?: boolean
  /** Which emote, and how many seconds into it. */
  emote?: { id: number; at: number } | null
}): Joints {
  const j: Joints = { ...REST, ...POSE_TARGETS[pose % POSE_TARGETS.length] }
  if (seated) {
    Object.assign(j, SEATED)
    /* Hands on the table, unless they are the sort who sits and thinks or folds their arms. */
    if (pose !== 2 && pose !== 3) Object.assign(j, { fwdL: 0.62, fwdR: 0.62, bendL: 0.95, bendR: 0.95, outL: 0.2, outR: 0.2, inL: 0.55, inR: 0.55, headZ: 0 })
  }

  const breath = Math.sin(time * 1.5)
  j.bow += breath * 0.008
  j.outL += breath * 0.01
  j.outR += breath * 0.01

  if (idle === 1) {
    const sway = Math.sin(time * 0.9)
    j.lean += sway * 0.025
    j.headZ -= sway * 0.035
  } else if (idle === 2) {
    const nod = Math.sin(time * 2.6)
    j.headX += nod * 0.06
    j.bow += nod * 0.012
  } else if (idle === 3) {
    /* Two slow waves out of step, so the glances never settle into a beat. */
    j.headY += Math.sin(time * 0.5) * 0.36 + Math.sin(time * 0.21 + 1) * 0.18
    j.headX += Math.sin(time * 0.37) * 0.05
  }

  if (emote) {
    const k = swell(emote.at / EMOTE_SECONDS)
    const beat = emote.at
    const to = (key: keyof Joints, value: number) => {
      j[key] += (value - j[key]) * k
    }
    switch (EMOTES[emote.id % EMOTES.length]) {
      case 'Wave':
        to('outR', 2.2)
        to('fwdR', 0.1)
        to('bendR', 0.25)
        to('inR', -0.5 + Math.sin(beat * 9) * 0.38)
        to('headZ', 0.08)
        break
      case 'Cheer':
        to('outL', 2.62 + Math.sin(beat * 9) * 0.08)
        to('outR', 2.62 - Math.sin(beat * 9) * 0.08)
        to('inL', 0)
        to('inR', 0)
        to('bendL', 0.12)
        to('bendR', 0.12)
        to('fwdL', 0)
        to('fwdR', 0)
        to('headX', -0.2)
        break
      case 'Dance': {
        const step = Math.sin(beat * 6)
        to('lean', step * 0.1)
        to('twist', Math.cos(beat * 3) * 0.3)
        to('outL', 0.9 + step * 0.5)
        to('outR', 0.9 - step * 0.5)
        to('bendL', 1.1)
        to('bendR', 1.1)
        to('headZ', -step * 0.1)
        if (!seated) {
          to('thighL', Math.max(0, step) * 0.5)
          to('thighR', Math.max(0, -step) * 0.5)
          to('kneeL', Math.max(0, step) * 0.8)
          to('kneeR', Math.max(0, -step) * 0.8)
        }
        break
      }
      case 'Shrug':
        to('outL', 0.5)
        to('outR', 0.5)
        to('fwdL', 0.2)
        to('fwdR', 0.2)
        to('bendL', 1.35)
        to('bendR', 1.35)
        to('inL', -0.8)
        to('inR', -0.8)
        to('headZ', 0.14)
        break
      case 'Bow':
        to('bow', 0.6)
        to('headX', 0.22)
        to('outR', 0.4)
        to('fwdR', 0.35)
        to('bendR', 1.5)
        to('inR', 1.2)
        break
    }
  }
  return j
}
