import { BoxGeometry, Group, type ShaderMaterial } from 'three'

import { INKS } from '@/features/print/inks'
import { HATS } from '../options'
import { ball, bead, dome, drum, ring, turned } from './forms'
import { put } from './put'

const witch = turned([[0.29, 0], [0.24, 0.11], [0.165, 0.3], [0.09, 0.5], [0.03, 0.66], [0, 0.69]])
const brim = turned([[0.2, 0.015], [0.4, -0.015], [0.56, -0.05], [0.57, -0.035], [0.4, 0.015], [0.2, 0.045]])
const bowler = turned([[0.315, 0], [0.32, 0.08], [0.29, 0.2], [0.2, 0.275], [0, 0.295]])
const curl = turned([[0.28, 0.01], [0.4, 0.0], [0.46, 0.03], [0.465, 0.045], [0.4, 0.02], [0.28, 0.035]])
const castle = turned([[0.3, 0], [0.31, 0.05], [0.25, 0.08], [0.235, 0.24], [0.26, 0.3], [0.31, 0.32], [0.31, 0.4], [0, 0.4]])
const band = turned([[0.28, 0], [0.295, 0.1], [0.315, 0.19], [0.3, 0.19], [0.275, 0.1], [0.262, 0]])
const mushroom = turned([[0.2, -0.03], [0.47, -0.05], [0.5, 0.02], [0.42, 0.18], [0.24, 0.29], [0, 0.32]])
const bucket = turned([[0.44, -0.07], [0.43, -0.055], [0.325, 0.06], [0.29, 0.2], [0.23, 0.235], [0, 0.24]])
const block = new BoxGeometry(1, 1, 1)

type Paint = (colour: string, inside?: boolean) => ShaderMaterial

export function addHat(head: Group, style: number, colour: string, trim: string, big: boolean, paint: Paint) {
  const kind = HATS[style] ?? 'Nothing'
  if (kind === 'Nothing') return
  const hat = new Group()
  hat.position.set(0, big ? 0.24 : 0.195, -0.02)
  hat.scale.setScalar(big ? 1.16 : 1.08)
  head.add(hat)
  const main = paint(colour, true)
  const second = paint(trim, true)
  const gold = paint(INKS.gold, true)
  const strap = (y: number, r: number, t = 0.16) => put(hat, ring, second, [0, y, 0], [Math.PI / 2, 0, 0], [r, r, t])

  switch (kind) {
    case 'Witch hat':
      hat.rotation.set(-0.14, 0, 0.07)
      put(hat, brim, main)
      put(hat, witch, main)
      strap(0.06, 0.262)
      break
    case 'Beret':
      hat.rotation.set(-0.08, 0, -0.2)
      put(hat, ball, main, [0.05, 0.06, -0.02], [0, 0, 0], [0.37, 0.12, 0.35])
      put(hat, bead, main, [0.05, 0.19, -0.02], [0, 0, 0], [0.014, 0.04, 0.014])
      break
    case 'Crown':
      hat.rotation.set(-0.06, 0, 0.08)
      put(hat, band, gold)
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2
        put(hat, dome, gold, [Math.sin(a) * 0.303, 0.17, Math.cos(a) * 0.303], [0, a, 0], [0.066, 0.13, 0.022])
        put(hat, bead, main, [Math.sin(a) * 0.306, 0.31, Math.cos(a) * 0.306], [0, 0, 0], 0.03)
      }
      break
    case 'Beanie':
      hat.position.y -= 0.08
      put(hat, dome, main, [0, 0, 0], [0, 0, 0], [0.355, 0.36, 0.365])
      strap(0.01, 0.33, 0.36)
      break
    case 'Rook':
      hat.rotation.set(-0.05, 0.3, 0.05)
      put(hat, castle, main)
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2
        put(hat, block, main, [Math.sin(a) * 0.262, 0.445, Math.cos(a) * 0.262], [0, a, 0], [0.16, 0.1, 0.08])
      }
      break
    case 'Jester':
      put(hat, dome, main, [0, -0.02, 0], [0, 0, 0], [0.355, 0.22, 0.36])
      for (const side of [-1, 1]) {
        const cloth = side === 1 ? main : second
        put(hat, ball, cloth, [side * 0.2, 0.2, 0], [0, 0, -side * 0.75], [0.14, 0.25, 0.15])
        put(hat, ball, cloth, [side * 0.41, 0.26, 0], [0, 0, -side * 1.75], [0.07, 0.16, 0.08])
        put(hat, bead, gold, [side * 0.55, 0.2, 0], [0, 0, 0], 0.046)
      }
      break
    case 'Bucket hat':
      hat.rotation.set(-0.08, 0, 0)
      put(hat, bucket, main)
      strap(0.08, 0.3, 0.1)
      break
    case 'Mushroom':
      hat.rotation.set(-0.06, 0, -0.06)
      put(hat, mushroom, main)
      put(hat, drum, paint(INKS.card), [0, -0.02, 0], [0, 0, 0], [0.27, 0.05, 0.27])
      for (const [a, up, r] of [[0.1, 0.34, 0.4], [1.4, 0.62, 0.33], [2.7, 0.35, 0.41], [4.1, 0.55, 0.35], [5.3, 0.25, 0.44], [0.8, 1.14, 0.19]] as const)
        put(hat, bead, paint(INKS.card), [Math.sin(a) * r, 0.02 + up * 0.22, Math.cos(a) * r], [1.2 - up, a, 0], [0.055, 0.055, 0.02])
      break
    default:
      put(hat, bowler, main)
      put(hat, curl, main)
      strap(0.05, 0.305, 0.12)
  }
}
