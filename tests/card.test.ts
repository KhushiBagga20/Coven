import { CLOTH, SUIT_ORDER, SUITS } from '@/features/deck/inks'
import { spaceCourt } from '@/components/coven/kinds'
import { CARD_FIELDS, cardFor, dealtCard, decodeCard, encodeCard, randomCard, type CardField } from '@/features/deck/player'

describe('player cards', () => {
  it('survive the trip through presence', () => {
    for (let i = 0; i < 200; i += 1) {
      const card = randomCard()
      const code = encodeCard(card)
      expect(code.length).toBeLessThanOrEqual(80)
      expect(decodeCard(code)).toEqual(card)
    }
  })

  it('read choices this build has never heard of as ones it has', () => {
    const wild = decodeCard('k1.zzzz')!
    for (const field of Object.keys(CARD_FIELDS) as CardField[]) expect(wild[field]).toBeLessThan(CARD_FIELDS[field])
  })

  it('are not made from nonsense, or from an old character', () => {
    for (const nonsense of [null, undefined, '', 'arjun', 'k1.', 'k1.<b>1', 'c1.2133051a203b']) expect(decodeCard(nonsense)).toBeNull()
  })

  it('never put a robe on a panel of its own colour', () => {
    for (let i = 0; i < 300; i += 1) {
      const card = randomCard()
      for (const { suit, cloth } of [card, dealtCard(`person-${i}`)]) expect(CLOTH[cloth]).not.toBe(SUITS[SUIT_ORDER[suit]!].field)
    }
  })

  it('deal everyone the same card every time, and use a chosen one when there is one', () => {
    expect(dealtCard('u1')).toEqual(dealtCard('u1'))
    expect(cardFor('u1', null, 'junk', 'k1.1203')).toEqual({ piece: 1, suit: 2, cloth: 0, pattern: 3 })
    expect(cardFor('u1', 'c1.2133')).toEqual(dealtCard('u1'))
  })

  it('give a space the same card on every screen', () => {
    expect(spaceCourt('gaming', 'abc')).toEqual(spaceCourt('gaming', 'abc'))
    expect(spaceCourt('gaming', 'abc').piece).toBe('knight')
  })
})
