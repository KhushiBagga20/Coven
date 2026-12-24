import type { Species, Stage } from '@/features/pet/types'

/** Each pet has its own card, the way each suit does. The names are only suggestions. */
export const PETS: { id: Species; label: string; names: string[]; stock: string; field: string; ink: string; wall: string }[] = [
  { id: 'cat', label: 'Kitten', names: ['Mochi', 'Biscuit', 'Gulab'], stock: '#f5eee1', field: '#d61a2c', ink: '#0c0a0a', wall: '#b8152a' },
  { id: 'pup', label: 'Puppy', names: ['Bruno', 'Laddoo', 'Toffee'], stock: '#d61a2c', field: '#f5eee1', ink: '#f5eee1', wall: '#d9c9b4' },
  { id: 'bunny', label: 'Bunny', names: ['Coco', 'Rasmalai', 'Puff'], stock: '#f5eee1', field: '#1b1616', ink: '#0c0a0a', wall: '#b8152a' },
  { id: 'panda', label: 'Panda', names: ['Bao', 'Momo', 'Dumpling'], stock: '#1b1616', field: '#b8152a', ink: '#f5eee1', wall: '#b8152a' },
]
export const petOf = (species: Species) => PETS.find((pet) => pet.id === species) ?? PETS[0]!

export const STAGE: Record<Stage, { now: string; next: string | null }> = {
  baby: { now: 'Baby', next: 'little one' },
  kid: { now: 'Little one', next: 'teen' },
  teen: { now: 'Teen', next: 'grown-up' },
  grown: { now: 'All grown up', next: null },
}
