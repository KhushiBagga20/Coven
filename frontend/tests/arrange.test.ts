import { arrange } from '@/features/space/arrange'

const REM = 16
const laptop = { width: 1100, height: 600 }
const crowd = (count: number) => Array.from({ length: count }, () => 0.42)

test('two people stand in one row, as tall as the room allows', () => {
  const { tall, across } = arrange(crowd(2), laptop, REM, 150)
  expect(across).toBe(2)
  expect(tall).toBe(Math.floor(600 - 4.7 * REM))
})

test('a crowd in a narrow room makes rows, and nobody is wider than it', () => {
  const room = { width: 580, height: 560 }
  const { tall, across, apart } = arrange(crowd(10), room, REM, 100)
  expect(across).toBeLessThan(10)
  expect(across * 0.42 * tall + (across - 1) * apart).toBeLessThanOrEqual(room.width)
})

test('people never shrink past being recognisable, and never drift apart', () => {
  expect(arrange(crowd(12), { width: 100, height: 60 }, REM, 128).tall).toBe(128)
  expect(arrange(crowd(1), { width: 4000, height: 400 }, REM, 128).apart).toBeLessThanOrEqual(5 * REM)
})

test('opening the chat never makes anyone bigger', () => {
  for (const count of [1, 2, 3, 5, 9, 13]) {
    const alone = arrange(crowd(count), laptop, REM, 1).tall
    const chatting = arrange(crowd(count), { ...laptop, width: 640 }, REM, 1).tall
    expect(chatting).toBeLessThanOrEqual(alone)
  }
})
