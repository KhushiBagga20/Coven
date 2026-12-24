import { dealCounts, dealRange, type Range } from './helpers'
import type { MafiaOptions, Role } from './types'

/** What each card does, how it wins, and one piece of advice, in plain words. */
export const ROLE_GUIDE: Record<Role, { you: string; night: string; win: string; tip: string }> = {
  villager: {
    you: 'You’re a citizen',
    night: 'You have no power. You mark who you suspect, and only you see it.',
    win: 'When everyone in the Family has been voted out.',
    tip: 'Listen for who changes their story. Your vote is all you have.',
  },
  mafia: {
    you: 'You’re in the Family',
    night: 'You and the Family choose someone to kill. The most picked dies; a tie is random.',
    win: 'When the Family equal the town in number.',
    tip: 'Act like a citizen, and steer suspicion onto someone else.',
  },
  godfather: {
    you: 'You’re the Godfather',
    night: 'You choose who the Family kill. Your word is final.',
    win: 'When the Family equal the town in number.',
    tip: 'If the Inspector checks you, you look innocent. Use it.',
  },
  doctor: {
    you: 'You’re the Doctor',
    night: 'You protect one person. If the Family come for them, they live.',
    win: 'When everyone in the Family has been voted out.',
    tip: 'Never the same person two nights running, and yourself only once.',
  },
  detective: {
    you: 'You’re the Inspector',
    night: 'You check one person. By morning you know if they’re in the Family.',
    win: 'When everyone in the Family has been voted out.',
    tip: 'Once you say what you know, the Family will come for you.',
  },
  jester: {
    you: 'You’re the Jester',
    night: 'You mark who you suspect, like a citizen.',
    win: 'Only if the town votes you out.',
    tip: 'Look a little suspicious, but not on purpose.',
  },
}

/** What each role is asked at night. Everyone has something, so nobody gives themselves away. */
export const NIGHT_ASK: Record<Role, { title: string; line: string; pick: string; picked: string; chose: (name: string) => string }> = {
  mafia: { title: 'Who dies tonight?', line: 'Agree on one person. The Doctor might still save them.', pick: 'Kill', picked: 'Your target', chose: (n) => `You chose ${n}.` },
  godfather: { title: 'Who dies tonight?', line: 'The Family follow your lead. The Doctor might still save them.', pick: 'Kill', picked: 'Your target', chose: (n) => `You chose ${n}.` },
  doctor: { title: 'Who will you protect?', line: 'If the Family come for them tonight, they live.', pick: 'Protect', picked: 'Protecting', chose: (n) => `You’re protecting ${n}.` },
  detective: { title: 'Who will you check?', line: 'By morning you’ll know if they’re in the Family.', pick: 'Check', picked: 'Checking', chose: (n) => `You’re checking ${n}.` },
  villager: { title: 'Who do you suspect?', line: 'Just a hunch, and only you will see it.', pick: 'Suspect', picked: 'Your hunch', chose: (n) => `You suspect ${n}.` },
  jester: { title: 'Who do you suspect?', line: 'Just a hunch, and only you will see it.', pick: 'Suspect', picked: 'Your hunch', chose: (n) => `You suspect ${n}.` },
}

/**
 * Which cards are in play for this table — as ranges, since the real counts
 * are a secret until the end (see `dealRange`). With the roll off, exact.
 */
export function rolesInPlay(n: number, options: MafiaOptions): { family: Range; doctors: Range; inspectors: Range; godfather: boolean; jester: boolean } {
  const d = dealCounts(n, options)
  if (options.randomPowers === false) return { family: [d.family, d.family], doctors: [d.doctors, d.doctors], inspectors: [d.detectives, d.detectives], godfather: d.godfather, jester: d.jester > 0 }
  const r = dealRange(n, options)
  return { family: r.family, doctors: r.doctors, inspectors: r.detectives, godfather: d.godfather, jester: d.jester > 0 }
}
