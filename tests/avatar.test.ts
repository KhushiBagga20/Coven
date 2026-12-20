/** The character code: what is saved to the account and sent over presence. */
import { avatarFor, decodeAvatar, defaultAvatar, encodeAvatar, randomAvatar } from '@/features/avatar/codec'
import { FIELDS, FIELD_ORDER } from '@/features/avatar/options'
import { EMOTE_SECONDS, jointsAt, SEAT, STAND } from '@/features/avatar/rig'

describe('avatar codes', () => {
  it('comes back exactly as it went in', () => {
    for (let i = 0; i < 200; i += 1) {
      const avatar = randomAvatar()
      expect(decodeAvatar(encodeAvatar(avatar))).toEqual(avatar)
    }
  })

  it('fits where the server keeps it', () => {
    const code = encodeAvatar(randomAvatar())
    expect(code.length).toBeLessThanOrEqual(63)
    expect(code).toMatch(/^c1\.[0-9a-z]{4,60}$/)
  })

  it('forgives codes from older and newer builds', () => {
    const short = decodeAvatar('c1.12')!
    expect(short.skin).toBe(1)
    expect(short.emote).toBe(0)
    const wild = decodeAvatar('c1.' + 'z'.repeat(40))!
    for (const field of FIELD_ORDER) expect(wild[field]).toBeLessThan(FIELDS[field].length)
  })

  it('refuses things that are not characters', () => {
    for (const nonsense of [null, undefined, '', 'arjun', 'c1.', 'c1.<b>', 'c2.1234']) expect(decodeAvatar(nonsense)).toBeNull()
  })

  it('gives the same person the same face until they choose one', () => {
    expect(defaultAvatar('user-1')).toEqual(defaultAvatar('user-1'))
    expect(defaultAvatar('user-1')).not.toEqual(defaultAvatar('user-2'))
    const chosen = randomAvatar()
    expect(avatarFor('user-1', null, encodeAvatar(chosen))).toEqual(chosen)
    expect(avatarFor('user-1', 'female_r_edecan')).toEqual(defaultAvatar('user-1'))
  })
})

describe('poses', () => {
  it('never produces a joint that is not a number', () => {
    for (let pose = 0; pose < FIELDS.pose.length; pose += 1)
      for (let idle = 0; idle < FIELDS.idle.length; idle += 1)
        for (let id = 0; id < FIELDS.emote.length; id += 1)
          for (const seated of [true, false])
            for (const at of [0, 0.3, 1.2, EMOTE_SECONDS])
              for (const angle of Object.values(jointsAt({ pose, idle, time: at * 7, seated, emote: { id, at } }))) expect(Number.isFinite(angle)).toBe(true)
  })

  it('sits people down', () => {
    expect(jointsAt({ pose: 1, idle: 0, time: 0, seated: true }).hipY).toBeCloseTo(SEAT + 0.09)
    expect(jointsAt({ pose: 1, idle: 0, time: 0 }).hipY).toBeCloseTo(STAND)
  })
})
