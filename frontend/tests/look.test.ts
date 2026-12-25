import { spaceCourt } from '@/components/coven/kinds'
import { CLOTH, clashes, SUIT_ORDER } from '@/features/deck/inks'
import { dealtLook, decodeLook, encodeLook, HAIR, LOOK_FIELDS, lookFor, POSES, randomLook, type LookField } from '@/features/people/look'

const FIELDS = Object.keys(LOOK_FIELDS) as LookField[]

describe('people', () => {
  it('survive the trip through presence and the account', () => {
    for (let i = 0; i < 200; i += 1) {
      const look = randomLook()
      const code = encodeLook(look)
      /* What auth.controller.ts takes. */
      expect(code).toMatch(/^(c1|k1)\.[0-9a-z]{4,60}$/)
      expect(decodeLook(code)).toEqual(look)
    }
  })

  it('fit every choice in one digit', () => {
    for (const field of FIELDS) expect(LOOK_FIELDS[field]).toBeLessThanOrEqual(36)
  })

  it('read choices this build has never heard of as ones it has', () => {
    const wild = decodeLook('k1.' + 'z'.repeat(FIELDS.length + 3))!
    for (const field of FIELDS) expect(wild[field]).toBeLessThan(LOOK_FIELDS[field])
  })

  it('are not made from nonsense, or from a character two versions old', () => {
    for (const nonsense of [null, undefined, '', 'arjun', 'k1.', 'k1.<b>1', 'c1.2133051a203b']) expect(decodeLook(nonsense)).toBeNull()
  })

  it('keep the colours of the card somebody had before', () => {
    const was = lookFor('u1', 'k1.1203')
    expect(was).toEqual({ ...dealtLook('u1'), back: 5, top: 0 })
    expect(CLOTH[was.top]).toBe(CLOTH[0])
  })

  it('look the same every time, and as chosen when they have chosen', () => {
    const mine = randomLook()
    expect(dealtLook('u1')).toEqual(dealtLook('u1'))
    expect(lookFor('u1', null, 'junk', encodeLook(mine))).toEqual(mine)
    expect(lookFor('u1', 'c1.2133')).toEqual(dealtLook('u1'))
  })

  it('are never dealt something that is only theirs to choose, or a background they vanish into', () => {
    for (let i = 0; i < 500; i += 1) {
      const look = dealtLook(`person-${i}`)
      expect(['Hijab', 'Turban']).not.toContain(HAIR[look.hair])
      expect(['Wheelchair', 'Shorts and a blade']).not.toContain(POSES[look.pose])
      expect(look.back).not.toBe(look.top)
    }
  })
})

describe('drawings', () => {
  it('has one for every choice, and for every reaction', async () => {
    const [{ default: bodies }, { default: heads }] = await Promise.all([import('@/features/people/art/bodies.json'), import('@/features/people/art/heads.json')])
    expect(bodies).toHaveLength(LOOK_FIELDS.pose)
    expect(heads.hair).toHaveLength(LOOK_FIELDS.hair)
    expect(heads.face).toHaveLength(LOOK_FIELDS.face + 6)
    expect(heads.beard).toHaveLength(LOOK_FIELDS.beard - 1)
    expect(heads.specs).toHaveLength(LOOK_FIELDS.glasses - 1)
  })
})

describe('space cards', () => {
  it('are the same on every screen, and never a robe on its own colour', () => {
    expect(spaceCourt('gaming', 'abc')).toEqual(spaceCourt('gaming', 'abc'))
    expect(spaceCourt('gaming', 'abc').piece).toBe('knight')
    for (let i = 0; i < 100; i += 1) {
      const { suit, cloth } = spaceCourt('friends', `space-${i}`)
      expect(clashes(SUIT_ORDER.indexOf(suit), CLOTH.indexOf(cloth as (typeof CLOTH)[number]))).toBe(false)
    }
  })
})
