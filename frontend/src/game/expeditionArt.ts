import { Group } from 'three'
import { Bricks, type Kit } from './kit'

const deep = '#142143'
const slate = '#486385'
const sea = '#088685'
const jade = '#18c3b1'
const aqua = '#68fff6'
const brass = '#be6116'
const gold = '#ffbc25'
const yellow = '#fff088'
const violet = '#862be7'
const lilac = '#d680ff'
const ice = '#ffe3ff'
const moss = '#428b31'

// A shared diamond seal links the ruined temple, the gate and its guardian.
function seal(k: Kit, x: number, y: number, z: number, size: number) {
  for (const [width, depth, color] of [
    [1, 0, deep],
    [0.88, 0.07, gold],
    [0.65, 0.13, '#52239e'],
    [0.48, 0.18, lilac],
    [0.23, 0.22, ice],
  ] as const) {
    const r = (size * width) / 4
    k.beam(x - r, y - r, z + depth * size, x + r, y + r, z + depth * size, r * 2.83, size * 0.1, color)
  }
}

function crystal(k: Kit, x: number, y: number, z: number, size: number, tilt: number) {
  // Split, stepped facets with a highlight running along the face of the shard.
  const facet = (dx: number, dz: number, bottom: number, top: number, width: number, color: string) => {
    const a = x + size * (dx + bottom * tilt)
    const b = x + size * (dx + top * tilt)
    const front = z + size * dz
    k.beam(a, y + size * bottom, front, b, y + size * top, front, size * width, size * width, color)
  }
  facet(0, 0, 0, 0.7, 0.29, '#7223ca')
  facet(0, 0, 0.26, 0.79, 0.27, violet)
  facet(0, 0, 0.73, 0.91, 0.2, '#b558ff')
  facet(0, 0, 0.88, 1, 0.1, lilac)
  facet(-0.054, 0.13, 0.26, 0.77, 0.083, lilac)
  facet(-0.054, 0.175, 0.57, 0.71, 0.038, ice)
}

export function makeVein(): Group {
  const set = new Bricks()
  const k = set.at()
  k.box(0, 0.135, 0, 1.44, 0.27, 1.1, deep)
  k.box(0, 0.35, -0.08, 1.12, 0.22, 0.94, slate, 0, true)
  crystal(k, 0.06, 0.3, -0.18, 1.3, -0.07)
  crystal(k, -0.29, 0.21, 0.05, 0.88, -0.39)
  crystal(k, 0.32, 0.2, 0.14, 0.98, 0.35)
  crystal(k, 0, 0.22, 0.32, 0.57, -0.2)
  k.box(-0.47, 0.31, 0.36, 0.43, 0.3, 0.3, slate)
  k.box(0.35, 0.29, 0.4, 0.51, 0.22, 0.27, '#607da2')
  return set.finish()
}

// Origin on the floor, at the outer face of the entrance. Tunnel recedes towards -Z.
function arch(k: Kit, inner: boolean) {
  const edge = inner ? '#334677' : '#7c98aa'
  const trim = inner ? '#775bce' : '#b9d3cb'
  const passage = inner ? '#2488b7' : '#090927'
  k.box(0, 2.1, -1.37, 3.48, 4.2, 0.16, passage)
  k.box(0, 0.055, -0.68, 3.54, 0.11, 1.36, deep)
  if (inner) {
    k.box(0, 1.82, -1.28, 2.68, 3.64, 0.08, '#20bfd6')
    k.box(0, 1.51, -1.22, 2.18, 3.02, 0.08, aqua)
    k.box(0, 1.32, -1.16, 1.76, 2.64, 0.08, '#ceffff')
    for (const y of [1.62, 2.13]) {
      for (const side of [-1, 1]) k.beam(0, y, -1.08, side * 0.48, y - 0.42, -1.08, 0.17, 0.14, sea)
    }
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const inset = Math.max(0, row - 2) * 0.38
      const y = 0.38 + row * 0.76
      const x = side * (2.13 - inset)
      k.box(x, y, -0.77, 1.02, 0.76, 1.44, row % 2 ? slate : edge)
      k.box(x, y, -0.17, 0.95, 0.72, 0.32, row % 2 ? edge : trim)
      if (row > 0) k.box(x - side * 0.35, y, -0.06, 0.13, 0.69, 0.12, row % 2 ? aqua : jade)
      if (row >= 3) k.box(side * 2.19, y, -0.77, 0.86, 0.76, 1.27, slate)
    }
    k.box(2.17 * side, 0.24, -0.31, 1.18, 0.48, 0.62, deep)
    k.box(2.17 * side, 0.51, -0.28, 1.16, 0.14, 0.58, brass)
    k.box(2.17 * side, 2.31, -0.31, 1.22, 0.19, 0.61, gold)
    seal(k, 2.13 * side, 1.44, 0, 0.65)
    for (const y of [0.87, 2.02]) k.box(2.13 * side, y, -0.04, 0.24, 0.22, 0.08, deep)
  }
  k.box(0, 4, -0.75, 5.6, 0.48, 1.37, deep)
  k.box(0, 4.29, -0.71, 5.85, 0.17, 1.37, gold)
  k.box(0, 4.53, -0.78, 6.13, 0.33, 1.54, edge)
  k.box(0, 3.78, -0.64, 1.74, 0.86, 1.14, sea)
  seal(k, 0, 3.96, -0.02, 1.27)
  for (const side of [-1, 1]) {
    k.box(side * 1.81, 4, -0.065, 1.72, 0.09, 0.08, aqua)
    k.box(side * 2.57, 3.82, -0.065, 0.12, 0.34, 0.08, aqua)
  }
}

function creeper(k: Kit, x: number, y: number, z: number, length: number) {
  k.box(x, y - length / 2, z, 0.095, length, 0.09, '#23733a')
  for (let i = 0; i < length / 0.32; i++) {
    const top = y - i * 0.31
    const dx = i % 2 ? -0.25 : 0.25
    k.beam(x, top, z, x + dx, top - 0.25, z + 0.05, 0.21, 0.14, i % 3 ? '#68b835' : moss)
  }
}

export function makeRuins(): Group {
  const set = new Bricks()
  const k = set.at()
  arch(set.at(0, 0, 2.19), false)
  // A weathered masonry core with staggered shoulders and moss caps.
  for (let i = 0; i < 8; i++) {
    const span = 4.46 - Math.max(0, i - 2) * 0.42
    const y = (i + 0.5) * 0.65
    const color = ['#526487', '#3b5671', '#648095'][i % 3]
    k.box(0, y, -0.82, 2 * span, 0.65, 3.32, color)
    for (const side of [-1, 1]) {
      if (span > 2.6) {
        k.box(side * (span + 2.5) * 0.5, y, 1.33, span - 2.5, 0.65, 1.34, color)
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 3.62
    k.box(x, 0.28, 1.87, 1.74, 0.56, 1.18, deep)
    k.box(x, 0.64, 1.87, 1.66, 0.16, 1.1, brass)
    k.box(x, 1.41, 1.81, 1.33, 1.38, 1.06, sea)
    k.box(x, 1.41, 2.34, 0.84, 1.18, 0.14, deep)
    k.box(x, 1.41, 2.43, 0.32, 0.84, 0.12, jade)
    k.box(x, 2.16, 1.82, 1.52, 0.18, 1.22, gold)
    k.box(x, 2.42, 1.83, 1.73, 0.34, 1.27, '#628598')
    k.box(x, 2.67, 1.83, 1.55, 0.16, 1.22, moss, 0, true)
    crystal(k, x, 2.71, 1.7, side > 0 ? 1.61 : 1.83, side * 0.11)
    crystal(k, x - 0.23 * side, 2.7, 2.06, 1.07, -side * 0.29)
    creeper(k, x + 0.52 * side, 2.77, 2.41, side > 0 ? 1.18 : 1.91)
    k.box(side * 2.04, 4.8, 1.37, 2, 0.23, 1.88, moss, 0, true)
    creeper(k, side * 2.75, 4.87, 2.36, side > 0 ? 1.37 : 0.78)
    creeper(k, side * 2.29, 4.87, 2.36, 0.6)
  }
  k.box(0, 4.94, 1.32, 3.18, 0.49, 1.75, sea)
  k.box(0, 5.25, 0, 4.9, 0.21, 4.47, moss)
  k.box(0, 5.45, 0.81, 3.14, 0.23, 2.06, deep)
  k.box(0, 5.59, 0.81, 2.88, 0.16, 1.91, gold)
  for (const side of [-1, 1]) crystal(k, side * 0.48, 5.61, 0.73, 1.07, side * 0.46)
  crystal(k, 0, 5.63, 1.14, 1.37, 0)
  return set.finish()
}

function torch(k: Kit, x: number, z: number) {
  k.box(x, 1.96, z, 0.3, 0.85, 0.43, deep)
  k.box(x, 2.38, z, 0.6, 0.24, 0.54, brass)
  k.box(x, 2.53, z, 0.7, 0.12, 0.58, gold)
  for (const side of [-1, 1]) k.beam(x, 2.48, z, x + side * 0.21, 3.01, z, 0.25, 0.32, '#ff5a1b')
  k.box(x, 2.89, z, 0.27, 0.75, 0.38, '#ffb70b')
  k.box(x, 2.8, z + 0.18, 0.18, 0.43, 0.12, yellow)
}

export function makeCavern(): Group {
  const cavern = new Group()
  // Each wall faces the room. All scenery remains outside the 17 × 17 arena.
  for (let face = 0; face < 4; face++) {
    const set = new Bricks()
    const k = set.at(0, 0, -8.5)
    const portal = face === 2
    k.box(0, -0.16, -1.2, 18, 0.56, 2.4, deep)
    const cornerHeight = face % 2 ? 6.43 : 7.16
    k.box(9.93, cornerHeight / 2, -1.43, 2.83, cornerHeight, 2.83, '#263464')
    for (let i = -9; i <= 9; i++) {
      const seed = (i + 10) * (43 + face * 38)
      const height = 6.7 + Math.sin(seed) * 1.14 + Math.cos(seed * 0.81) * 0.78
      const setback = portal && Math.abs(i) <= 3 ? 1.88 : 0.74 + (seed % 3) * 0.26
      const color = ['#1f2552', '#2c3569', '#282b5e', '#314475'][seed % 4]
      k.box(i, height * 0.5, -1.6 - setback, 1, height, 3.2, color)
      k.box(i, height, -1.6 - setback, 1.02, 0.31, 3.22, '#3a497a')
      if (portal && Math.abs(i) <= 3) continue
      const h = 0.46 + (seed % 6) * 0.23
      k.box(i, h * 0.5, -0.81, 1, h, 1.6, '#384d80')
      if (Math.abs(i) === 6 || (!portal && i === 0)) {
        crystal(k, i, h, -0.46, 2.27, 0.13)
        crystal(k, i - 0.17, h, -0.33, 1.55, -0.42)
      }
    }
    for (const side of [-1, 1]) {
      k.box(4 * side, 1.76, -0.96, 0.9, 3.52, 1.25, slate)
      k.box(4 * side, 3.57, -0.95, 1.1, 0.2, 1.49, sea)
      k.box(4 * side, 3.75, -0.95, 1.19, 0.18, 1.52, deep)
      torch(k, 4 * side, -0.32)
    }
    if (portal) arch(set.at(0, 0, -8.83), true)
    if (face === 0) {
      k.box(0, 4.92, -0.69, 5.78, 0.42, 1.19, sea)
      for (const side of [-1, 1]) k.box(1.99 * side, 4.91, -0.18, 1.48, 0.1, 0.28, aqua)
      seal(k, 0, 4.94, -0.48, 1.74)
    }
    const wall = set.finish()
    wall.rotation.y = (Math.PI * face) / 2
    cavern.add(wall)
  }
  return cavern
}

function arm(side: number) {
  const set = new Bricks()
  const k = set.at()
  k.box(0, -0.51, 0, 0.51, 1.26, 0.56, deep)
  k.box(0, 0, 0, 0.86, 0.62, 0.94, sea)
  k.box(0, 0.25, 0, 0.9, 0.16, 1.03, gold)
  k.box(0, 0.41, 0, 0.69, 0.19, 0.82, jade, 0, true)
  seal(k, 0, -0.02, 0.445, 0.52)
  k.box(0, -0.59, 0, 0.6, 0.24, 0.68, jade)
  k.box(0, -0.79, 0.08, 0.83, 0.21, 0.89, gold)
  k.box(0, -1.16, 0.08, 0.84, 0.61, 0.92, sea)
  k.box(0, -1.17, 0.56, 0.79, 0.41, 0.12, deep)
  for (let i = -1; i <= 1; i++) k.box(i * 0.25, -1.26, 0.56, 0.22, 0.52, 0.24, jade)
  k.box(-side * 0.39, -1.12, 0.31, 0.22, 0.37, 0.5, gold)
  const result = set.finish()
  result.name = side < 0 ? 'leftArm' : 'rightArm'
  result.position.set(side * 1.2, 2.35, 0)
  return result
}

export function makeGuardian(): Group {
  const set = new Bricks()
  const k = set.at()
  for (const side of [-1, 1]) {
    const x = side * 0.43
    k.box(x, 0.11, 0.08, 0.8, 0.22, 0.96, deep)
    k.box(x, 0.35, 0.08, 0.76, 0.31, 0.91, sea)
    k.box(x, 0.56, 0, 0.74, 0.16, 0.77, gold)
    k.box(x, 0.87, 0, 0.56, 0.49, 0.64, jade)
    for (const dx of [-0.2, 0, 0.2]) k.box(x + dx, 0.33, 0.54, 0.17, 0.24, 0.15, jade)
  }
  k.box(0, 1.17, 0, 1.33, 0.42, 0.81, deep)
  k.box(0, 1.31, 0, 1.48, 0.16, 0.98, gold)
  k.box(0, 1.88, 0, 1.54, 0.99, 1.08, sea)
  k.box(0, 2.28, 0, 1.76, 0.32, 1.12, jade)
  for (const side of [-1, 1]) {
    k.beam(0.63 * side, 2.38, 0.57, 0.25 * side, 1.61, 0.57, 0.15, 0.14, gold)
    k.beam(0.57 * side, 2.3, -0.55, 0.14 * side, 1.67, -0.55, 0.14, 0.12, deep)
  }
  seal(k, 0, 1.96, 0.56, 1.08)
  k.box(0, 2.81, 0, 1.22, 0.84, 1.03, deep)
  k.box(0, 2.53, 0.13, 0.87, 0.23, 1.02, sea)
  for (const side of [-1, 1]) {
    k.box(side * 0.54, 2.89, 0, 0.26, 0.68, 1.16, sea)
    k.beam(side * 0.07, 2.77, 0.54, side * 0.43, 2.88, 0.54, 0.19, 0.11, violet)
    k.box(side * 0.24, 2.823, 0.598, 0.19, 0.126, 0.056, '#ff97ff')
    k.beam(side * 0.02, 2.94, 0.6, side * 0.63, 3.12, 0.6, 0.16, 0.17, jade)
    k.beam(side * 0.48, 3.15, 0, side * 0.83, 3.49, 0, 0.19, 0.54, gold)
  }
  k.box(0, 3.23, 0, 1.35, 0.15, 1.18, gold)
  k.box(0, 3.39, 0, 1.06, 0.22, 0.99, sea, 0, true)
  seal(k, 0, 3.2, 0.62, 0.49)
  const guardian = set.finish()
  guardian.add(arm(-1), arm(1))
  return guardian
}
