import type { Group } from 'three'
import type { PieceKind } from './construction'
import { Bricks, type Kit } from './kit'

const cream = '#fff5d6'
const navy = '#164066'
const turquoise = '#03b7b1'
const mint = '#63e4e6'
const vermilion = '#ef3830'
const honey = '#ffbe1c'

function stone(k: Kit) {
  k.box(0, 0.18, 0, 1, 0.36, 1, '#7891a5')
  for (const side of [-1, 1]) {
    k.box(side * 0.25, 0.52, 0, 0.5, 0.32, 1, side < 0 ? '#9fb2bf' : '#8b9eb3')
  }
  k.box(0, 0.84, 0, 1, 0.32, 1, '#abbecb', 0, true)
}

function plank(k: Kit) {
  for (const [i, color] of ['#bc622b', '#e08430', '#f8a245'].entries()) {
    k.box(0, (i + 0.5) / 3, 0, 2, 1 / 3, 0.97, color, 0, i === 2)
  }
  for (const x of [-0.78, 0.78]) {
    k.box(x, 0.5, 0, 0.16, 0.96, 0.98, '#a14923')
    for (const y of [0.18, 0.82]) k.box(x, y, 0, 0.086, 0.086, 1, '#ffc471')
  }
}

function windowBrick(k: Kit) {
  k.box(0, 0.5, 0, 1.8, 0.72, 0.36, mint)
  for (const x of [-0.92, 0.92]) k.box(x, 0.5, 0, 0.16, 0.72, 0.92, cream)
  k.box(0, 0.5, 0, 0.1, 0.72, 0.58, cream)
  k.box(0, 0.5, 0, 1.74, 0.07, 0.54, cream)
  for (const z of [-0.187, 0.187]) {
    for (const x of [-0.63, 0.26]) {
      k.beam(x, 0.61, z, x + 0.17, 0.78, z, 0.07, 0.03, '#dcfffd')
    }
  }
  k.box(0, 0.07, 0, 2, 0.14, 1, turquoise)
  k.box(0, 0.93, 0, 2, 0.14, 1, cream, 0, true)
}

function roof(k: Kit) {
  // The low edge faces +Z. Keep a full row of studs along the ridge.
  k.box(0, 0.1, 0, 2, 0.2, 1, '#aa2430')
  for (const side of [-1, 1]) {
    k.box(side * 0.5, 0.3, 0, 1, 0.2, 1, '#ff4634')
    k.box(side * 0.5, 0.5, -0.125, 1, 0.2, 0.75, '#e02d28')
    k.box(side * 0.5, 0.8, -0.25, 1, 0.4, 0.5, vermilion, 0, true)
  }
}

function lamp(k: Kit) {
  k.box(0, 0.08, 0, 1, 0.16, 1, navy)
  k.box(0, 0.2, 0, 0.84, 0.08, 0.84, honey)
  k.box(0, 0.5, 0, 0.68, 0.52, 0.68, '#fff6a6')
  for (const x of [-0.33, 0.33]) {
    for (const z of [-0.33, 0.33]) k.box(x, 0.5, z, 0.1, 0.52, 0.1, '#db760b')
  }
  k.box(0, 0.82, 0, 0.92, 0.12, 0.92, navy)
  k.box(0, 0.94, 0, 0.62, 0.12, 0.62, honey, 0, true)
}

function cabin(k: Kit) {
  // The player can walk through the 1.6 × 2.5 opening in the south wall.
  k.box(0, 0.05, 0, 4, 0.1, 3, '#bb6a32')
  k.box(0, 0.1, 0.55, 1.54, 0.025, 1.22, turquoise)
  for (const z of [0.12, 0.98]) k.box(0, 0.11, z, 1.54, 0.02, 0.09, cream)
  for (let i = 0; i < 6; i++) {
    const y = 0.3 + i * 0.4
    const color = i === 0 ? navy : i % 2 ? '#ffc030' : '#ffad22'
    if (i < 2 || i === 5) k.box(0, y, -1.375, 4, 0.4, 0.25, color)
    for (const side of [-1, 1]) {
      if (i >= 2 && i < 5) k.box(1.5 * side, y, -1.375, 1, 0.4, 0.25, color)
      k.box(1.875 * side, y, 0, 0.25, 0.4, 2.5, color)
      k.box(1.485 * side, y, 1.375, 1.03, 0.4, 0.25, color)
    }
  }
  k.box(0, 2.61, 0, 4.1, 0.22, 3.12, cream)
  k.box(0, 2.77, 0, 4.18, 0.1, 3.2, navy)

  // The rear window is also visible from inside the cabin.
  k.box(0, 1.5, -1.375, 1.82, 1, 0.16, mint)
  for (const y of [0.96, 2.04]) k.box(0, y, -1.375, 2.08, 0.12, 0.39, cream)
  for (const x of [-0.95, 0, 0.95]) k.box(x, 1.5, -1.375, 0.1, 0.97, 0.29, cream)
  k.box(0, 1.5, -1.375, 1.86, 0.08, 0.26, cream)

  // Inset glass, shutters and sill on both sides.
  for (const side of [-1, 1]) {
    const x = side * 2
    k.box(x, 1.54, 0, 0.12, 1.25, 1.32, cream)
    k.box(x * 1.032, 1.54, 0, 0.04, 1.02, 1.08, '#149fb9')
    k.box(x * 1.043, 1.57, 0, 0.03, 0.92, 0.99, mint)
    k.box(x * 1.05, 1.54, 0, 0.055, 1.08, 0.085, cream)
    k.box(x * 1.05, 1.55, 0, 0.055, 0.085, 1.14, cream)
    k.box(x, 0.92, 0, 0.29, 0.12, 1.49, cream)
    for (const z of [-0.88, 0.88]) {
      k.box(x, 1.55, z, 0.14, 1.18, 0.36, '#008d92')
      for (const y of [1.25, 1.55, 1.85]) k.box(x * 1.04, y, z, 0.07, 0.23, 0.26, turquoise)
    }
  }

  for (const side of [-1, 1]) {
    const x = side * 1.4
    k.box(0.89 * side, 1.3, 1.43, 0.18, 2.4, 0.39, cream)
    for (const z of [-1.44, 1.44]) k.box(1.92 * side, 1.3, z, 0.25, 2.4, 0.26, cream)
    k.box(x, 1.62, 1.51, 0.74, 1.12, 0.13, cream)
    k.box(x, 1.62, 1.58, 0.56, 0.94, 0.05, '#007e98')
    k.box(x, 1.59, 1.61, 0.48, 0.84, 0.03, mint)
    k.box(x, 1.68, 1.62, 0.62, 0.07, 0.04, cream)
    k.beam(x - 0.15, 1.77, 1.63, x, 1.92, 1.63, 0.065, 0.025, '#dcfffd')
    // Two flowering plants in each window box.
    k.box(x, 0.8, 1.52, 0.69, 0.25, 0.21, '#b34824')
    k.box(x, 0.95, 1.52, 0.8, 0.09, 0.25, '#fc6638')
    k.box(x, 1.02, 1.56, 0.73, 0.14, 0.16, '#50b322')
    for (const offset of [-0.17, 0.17]) {
      const petals = offset * side < 0 ? '#ff3962' : cream
      k.box(x + offset, 1.18, 1.57, 0.26, 0.12, 0.12, petals)
      k.box(x + offset, 1.18, 1.57, 0.12, 0.26, 0.13, petals)
      k.box(x + offset, 1.18, 1.64, 0.08, 0.08, 0.02, honey)
    }
  }

  // A stepped gable with a bright diamond skylight, capped by a studded ridge.
  for (let i = 0; i < 6; i++) {
    const x = 1.83 - i * 0.3
    const y = 2.92 + i * 0.2
    k.box(0, y, 0, 2 * x - 0.36, 0.2, 2.96, '#ffbe26')
    for (const side of [-1, 1]) {
      k.box(side * x, y, 0, 0.62, 0.22, 3.28, i % 2 ? vermilion : '#ff4831')
    }
  }
  k.box(0, 4.12, 0, 0.62, 0.2, 3.28, '#c7222c', 0, true)
  k.beam(-0.23, 3.01, 1.5, 0.23, 3.47, 1.5, 0.65, 0.14, cream)
  k.beam(-0.16, 3.08, 1.58, 0.16, 3.4, 1.58, 0.45, 0.08, navy)
  k.beam(-0.11, 3.13, 1.62, 0.11, 3.35, 1.62, 0.31, 0.04, mint)
  k.box(1.14, 3.8, -0.76, 0.56, 1.02, 0.59, cream)
  k.box(1.14, 4.16, -0.76, 0.6, 0.14, 0.63, '#e47635')
  k.box(1.14, 4.38, -0.76, 0.72, 0.18, 0.75, navy)
  k.box(1.14, 4.475, -0.76, 0.45, 0.05, 0.48, '#151934')
}

const models = { stone, plank, window: windowBrick, roof, lamp, cabin }

export function makePiece(kind: PieceKind): Group {
  const bricks = new Bricks()
  models[kind](bricks.at())
  return bricks.finish()
}
