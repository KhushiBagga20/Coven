import { spaceHeard } from '@/features/music/musicSeat'

test('the music stays on while you change how you look, and stops when you leave', () => {
  expect(spaceHeard('/dashboard/abc', null, '/card')).toBe('abc')
  expect(spaceHeard('/dashboard/abc/study', null, '/card')).toBe('abc')
  expect(spaceHeard('/card', '/dashboard/abc/music', '/card')).toBe('abc')
  expect(spaceHeard('/card', '/dashboard', '/card')).toBeNull()
  expect(spaceHeard('/card', undefined, '/card')).toBeNull()
  expect(spaceHeard('/dashboard', '/dashboard/abc', '/card')).toBeNull()
  expect(spaceHeard('/games', '/dashboard/abc', '/card')).toBeNull()
})
