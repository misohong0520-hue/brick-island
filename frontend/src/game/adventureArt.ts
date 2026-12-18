import type { Group } from 'three'
import { Bricks, type Kit } from './kit'

const ink = '#161d3d'
const ivory = '#fff9db'
const gold = '#ffb519'
const brass = '#ce6613'
const shine = '#ffe678'
const shells = [
  { body: '#fb4425', light: '#ff8921', dark: '#b81f35', spot: '#ffca33' },
  { body: '#00b5b0', light: '#24e2c8', dark: '#086692', spot: '#e0ff68' },
  { body: '#993dee', light: '#d275ff', dark: '#5625b3', spot: '#ff93cb' },
]
type Shell = (typeof shells)[number]

// Each claw turns around its own shoulder, independent of the shell and legs.
function claw(side: number, color: Shell) {
  const set = new Bricks()
  const k = set.at()
  k.beam(0, 0, 0, side * 0.28, 0.05, 0.18, 0.16, 0.16, color.dark)
  k.box(side * 0.26, 0.16, 0.21, 0.39, 0.31, 0.32, color.body)
  k.box(side * 0.26, 0.14, 0.365, 0.24, 0.16, 0.04, color.light)
  k.beam(side * 0.1, 0.25, 0.21, side * 0.14, 0.48, 0.21, 0.125, 0.21, color.light)
  k.box(side * 0.385, 0.415, 0.21, 0.15, 0.28, 0.26, color.body)
  k.beam(side * 0.43, 0.51, 0.21, side * 0.23, 0.61, 0.21, 0.136, 0.22, color.light)
  const group = set.finish()
  group.name = side < 0 ? 'leftClaw' : 'rightClaw'
  group.position.set(side * 0.34, 0.44, 0.15)
  return group
}

export function makeCritter(index: number): Group {
  const color = shells[index] ?? shells[0]
  const set = new Bricks()
  const k = set.at()
  // A stepped, striped shell with a pair of exposed studs.
  k.box(0, 0.39, -0.1, 0.86, 0.3, 0.72, color.dark)
  k.box(0, 0.61, -0.155, 0.91, 0.18, 0.69, color.body)
  k.box(0, 0.73, -0.17, 0.83, 0.08, 0.62, color.spot)
  k.box(0, 0.83, -0.18, 0.7, 0.14, 0.54, color.light)
  for (const side of [-1, 1]) {
    k.cylinder(0.17 * side, 0.93, -0.23, 0.11, 0.11, 0.08, color.light, 10)
    for (const z of [-0.32, -0.09, 0.14]) {
      const knee = (z === -0.09 ? 0.61 : 0.53) * side
      k.beam(0.28 * side, 0.34, z, knee, 0.24, z, 0.14, 0.16, color.light)
      k.beam(knee, 0.28, z, knee + 0.07 * side, 0.06, z, 0.14, 0.16, color.body)
      k.box(knee + 0.075 * side, 0.05, z, 0.15, 0.1, 0.18, color.dark)
    }
  }
  k.box(0, 0.56, 0.215, 0.79, 0.41, 0.37, color.body)
  k.box(0, 0.37, 0.21, 0.65, 0.14, 0.36, ivory)
  k.box(0, 0.53, 0.405, 0.28, 0.11, 0.04, ink)
  k.box(0, 0.493, 0.428, 0.14, 0.04, 0.02, '#ff557b')
  for (const side of [-1, 1]) {
    const x = side * 0.186
    k.box(0.26 * side, 0.595, 0.41, 0.1, 0.052, 0.04, color.spot)
    k.box(0.095 * side, 0.56, 0.43, 0.06, 0.06, 0.025, ivory)
    k.box(x, 0.85, 0.21, 0.14, 0.33, 0.14, color.light)
    k.box(x, 0.981, 0.244, 0.355, 0.38, 0.29, color.dark)
    k.box(x, 0.98, 0.303, 0.32, 0.34, 0.25, '#ffffff')
    k.box(x * 0.85, 0.971, 0.431, 0.18, 0.237, 0.046, ink)
    k.box(x * 0.85 - 0.03, 1.023, 0.455, 0.065, 0.066, 0.018, '#ffffff')
    k.beam(0.028 * side, 1.075, 0.43, 0.349 * side, 1.203, 0.43, 0.082, 0.09, ink)
  }
  const model = set.finish()
  model.add(claw(-1, color), claw(1, color))
  return model
}

const wood = '#89341e'
const walnut = '#56202a'
const velvet = '#841943'

function treasure(k: Kit) {
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const count = 2 + ((row * 3 + col) % 4)
      for (let i = 0; i < count; i++) {
        const x = (col - 1.5) * 0.275 + Math.sin(i + row) * 0.032
        k.cylinder(x, 0.54 + i * 0.046, (row - 1) * 0.24, 0.141, 0.141, 0.046, i % 2 ? gold : shine, 12)
      }
    }
  }
  for (const [x, y, z, color] of [
    [-0.38, 0.72, 0.13, '#f9356d'],
    [0.01, 0.81, -0.04, '#14f2fa'],
    [0.34, 0.74, 0.18, '#32ed8f'],
  ] as const) {
    k.beam(x - 0.094, y - 0.094, z, x + 0.094, y + 0.094, z, 0.26, 0.22, color)
    k.beam(x - 0.09, y, z + 0.11, x - 0.01, y + 0.08, z + 0.11, 0.04, 0.02, ivory)
  }
}

export function makeChest(open: boolean): Group {
  const base = new Bricks()
  const k = base.at()
  k.box(0, 0.055, 0, 1.38, 0.11, 0.98, brass)
  k.box(0, 0.125, 0, 1.38, 0.06, 0.98, gold)
  for (let i = 0; i < 3; i++) {
    k.box(0, 0.215 + 0.12 * i, 0, 1.32, 0.12, 0.91, i % 2 ? '#a14322' : wood)
  }
  k.box(0, 0.56, 0, 1.38, 0.09, 0.98, gold)
  k.box(0, 0.605, 0, 1.2, 0.02, 0.82, velvet)
  for (const side of [-1, 1]) {
    const x = side * 0.52
    k.box(x, 0.33, 0, 0.14, 0.4, 0.965, gold)
    for (const y of [0.21, 0.46]) k.box(x, y, 0, 0.064, 0.064, 1, shine)
    k.box(0.665 * side, 0.34, 0, 0.046, 0.23, 0.33, walnut)
    k.box(0.674 * side, 0.38, 0, 0.05, 0.08, 0.22, gold)
  }
  k.box(0, 0.46, 0.48, 0.43, 0.385, 0.05, walnut)
  k.beam(-0.155, 0.305, 0.51, 0.155, 0.615, 0.51, 0.435, 0.05, gold)
  k.beam(-0.112, 0.348, 0.531, 0.112, 0.572, 0.531, 0.317, 0.046, '#036799')
  k.beam(-0.085, 0.375, 0.55, 0.085, 0.545, 0.55, 0.24, 0.044, '#24fafa')
  k.beam(-0.095, 0.46, 0.572, -0.009, 0.546, 0.572, 0.037, 0.015, ivory)
  if (open) treasure(k)

  // Keep the pivot on the rear rim so both states share the same lid.
  const lid = new Bricks()
  const p = lid.at(0, 0, 0.49)
  p.box(0, 0.0225, 0, 1.38, 0.045, 0.98, brass)
  p.box(0, 0.068, 0, 1.38, 0.046, 0.98, shine)
  if (open) {
    p.box(0, -0.006, 0, 1.19, 0.03, 0.79, velvet)
    p.box(0, -0.023, 0, 0.38, 0.02, 0.38, gold, Math.PI / 4)
    p.box(0, -0.034, 0, 0.24, 0.02, 0.24, velvet, Math.PI / 4)
    p.box(0, -0.04, 0, 0.12, 0.02, 0.12, shine, Math.PI / 4)
    for (const side of [-1, 1]) p.box(side * 0.4, -0.023, 0, 0.24, 0.02, 0.056, gold)
  }
  for (let i = 0; i < 3; i++) {
    const d = 0.91 - i * 0.19
    const y = 0.143 + i * 0.104
    p.box(0, y, 0, 1.34, 0.104, d, i % 2 ? wood : '#a94520', 0, i === 2)
    for (const side of [-1, 1]) p.box(0.52 * side, y, 0, 0.15, 0.116, d + 0.046, gold)
  }
  const model = base.finish()
  const cover = lid.finish()
  cover.name = 'lid'
  cover.position.set(0, 0.615, -0.49)
  if (open) cover.rotation.x = -1.79
  model.add(cover)
  return model
}
