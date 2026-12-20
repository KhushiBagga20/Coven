import { EMOTES } from './options'

/**
 * How a figure stands and moves: joint angles as plain numbers.
 *
 * Poses are targets, idles and emotes are offsets over time, and the figure
 * eases toward whatever the sum is. Nothing here knows about three.js, which
 * is what lets it be tested and reused.
 */
export type Joints = {
  /** Height of the hips, in units. Standing is STAND. */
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
  /** Shins folded in across each other, for sitting on the floor. */
  fold: number
}

export const STAND = 0.5
/** How high a seat is, for figures in the room. */
export const SEAT = 0.34

const REST: Joints = {
  hipY: STAND, lean: 0, twist: 0, bow: 0, headX: 0, headY: 0, headZ: 0,
  outL: 0.2, outR: 0.2, fwdL: 0, fwdR: 0, bendL: 0.18, bendR: 0.18, inL: 0, inR: 0,
  thighL: 0, thighR: 0, splayL: 0.03, splayR: 0.03, kneeL: 0, kneeR: 0, fold: 0,
}

const POSE_TARGETS: Partial<Joints>[] = [
  {},
  { outL: 0.95, outR: 0.95, bendL: 0.25, bendR: 0.25, inL: 1.75, inR: 1.75, fwdL: -0.15, fwdR: -0.15 },
  { outR: 0.15, fwdR: 0.75, bendR: 1.95, inR: 0.35, outL: 0.1, fwdL: 0.5, bendL: 1.1, inL: 0.9, headZ: -0.1, headX: -0.06 },
  { outL: 0.5, outR: 0.5, fwdL: -0.4, fwdR: -0.4, bendL: 0.5, bendR: 0.5, bow: -0.1, headX: -0.14, splayL: 0.13, splayR: 0.13 },
  { hipY: 0.12, thighL: 1.5, thighR: 1.5, splayL: 0.8, splayR: 0.8, kneeL: 0.12, kneeR: 0.12, fold: 1.95, fwdL: 0.6, fwdR: 0.6, bendL: 0.7, bendR: 0.7, inL: 0.2, inR: 0.2 },
]

/** Sitting on something at SEAT height, whatever pose they chose. */
const SEATED: Partial<Joints> = {
  hipY: SEAT + 0.12, thighL: 1.5, thighR: 1.5, splayL: 0.14, splayR: 0.14, kneeL: 1.42, kneeR: 1.42, fold: 0,
}

export const EMOTE_SECONDS = 2.6

/** 0 → 1 → 0 across an emote, quick at both ends. */
const swell = (p: number) => Math.min(1, p * 6, (1 - p) * 6)

export function jointsAt({
  pose,
  idle,
  time,
  seated = false,
  emote,
}: {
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
    /* Their own pose still says what the arms do; hands rest on knees by default. */
    if (pose === 0 || pose === 4) Object.assign(j, { fwdL: 0.75, fwdR: 0.75, bendL: 0.45, bendR: 0.45, outL: 0.12, outR: 0.12, inL: 0, inR: 0 })
  }

  const breath = Math.sin(time * 1.7)
  j.bow += breath * 0.012
  j.outL += breath * 0.02
  j.outR += breath * 0.02

  if (idle === 1) {
    const sway = Math.sin(time * 1.1)
    j.lean += sway * 0.045
    j.headZ -= sway * 0.06
    j.outL += sway * 0.05
    j.outR -= sway * 0.05
  } else if (idle === 2) {
    const hop = Math.abs(Math.sin(time * 2.4))
    j.hipY += hop * 0.03
    j.headX += (0.5 - hop) * 0.08
    j.bendL += hop * 0.12
    j.bendR += hop * 0.12
  } else if (idle === 3) {
    /* Two slow waves out of step, so the glances never settle into a beat. */
    j.headY += Math.sin(time * 0.55) * 0.34 + Math.sin(time * 0.23 + 1) * 0.16
    j.headX += Math.sin(time * 0.41) * 0.07
  }

  if (emote) {
    const k = swell(Math.min(1, emote.at / EMOTE_SECONDS))
    const beat = emote.at
    const to = (key: keyof Joints, value: number) => {
      j[key] += (value - j[key]) * k
    }
    switch (EMOTES[emote.id % EMOTES.length]) {
      case 'Wave':
        to('outR', 2.35 + Math.sin(beat * 11) * 0.22)
        to('fwdR', 0)
        to('bendR', 0.2)
        to('inR', -0.35 + Math.sin(beat * 11) * 0.35)
        to('headZ', 0.12)
        break
      case 'Cheer':
        to('outL', 2.7 + Math.sin(beat * 13) * 0.14)
        to('outR', 2.7 - Math.sin(beat * 13) * 0.14)
        to('inL', 0)
        to('inR', 0)
        to('bendL', 0.15)
        to('bendR', 0.15)
        to('headX', -0.22)
        if (!seated) j.hipY += Math.abs(Math.sin(beat * 6.5)) * 0.13 * k
        break
      case 'Dance': {
        const step = Math.sin(beat * 7)
        to('lean', step * 0.17)
        to('twist', Math.cos(beat * 3.5) * 0.35)
        to('outL', 1.1 + step * 0.8)
        to('outR', 1.1 - step * 0.8)
        to('bendL', 0.9)
        to('bendR', 0.9)
        to('headZ', -step * 0.16)
        if (!seated) {
          to('thighL', Math.max(0, step) * 0.6)
          to('thighR', Math.max(0, -step) * 0.6)
          to('kneeL', Math.max(0, step) * 0.9)
          to('kneeR', Math.max(0, -step) * 0.9)
        }
        break
      }
      case 'Shrug':
        to('outL', 0.62)
        to('outR', 0.62)
        to('bendL', 1.2)
        to('bendR', 1.2)
        to('inL', -0.95)
        to('inR', -0.95)
        to('fwdL', 0.1)
        to('fwdR', 0.1)
        to('headZ', 0.2)
        break
      case 'Bow':
        to('bow', 0.75)
        to('headX', 0.3)
        to('outL', 0.25)
        to('outR', 0.6)
        to('fwdR', 0.3)
        to('bendR', 1.3)
        to('inR', 1.1)
        break
    }
  }

  return j
}
