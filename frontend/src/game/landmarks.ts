import type { Kit } from './kit'

const navy = '#163654'
const ivory = '#fff4d4'
const red = '#ed3430'
const teal = '#00a9a7'
const gold = '#ffbc16'
const timber = '#81452e'
const TAU = Math.PI * 2

// Local coordinates for all three builds: +Z faces the approach, y=0 is walkable.
export function lighthouse(kit: Kit) {
  kit.cylinder(0, 0.12, 0, 2, 2, 0.24, '#526378', 16)
  const radius = (row: number) => 1.88 - row * 0.045
  for (let row = 0; row < 16; row++) {
    const stripe = (row >= 5 && row < 8) || (row >= 11 && row < 14)
    const r = radius(row)
    kit.cylinder(0, 0.24 + (row + 0.5) * 0.405, 0, r - 0.018, r, 0.405, stripe ? red : ivory, 16)
  }

  // Recessed, double-panel sea-green door, a port light, and a brass handle.
  kit.box(0, 1.06, 1.79, 1.34, 1.96, 0.37, navy)
  kit.box(0, 1.04, 1.99, 1.08, 1.76, 0.11, '#007680')
  for (const x of [-0.24, 0.24]) {
    kit.box(x, 0.69, 2.05, 0.4, 0.88, 0.06, teal)
  }
  kit.box(0, 1.55, 2.06, 0.74, 0.56, 0.08, navy)
  kit.box(0, 1.55, 2.11, 0.55, 0.39, 0.05, '#9df4ff')
  kit.box(0.37, 1.08, 2.12, 0.14, 0.14, 0.13, gold)
  kit.box(0, 2.1, 1.87, 1.55, 0.15, 0.61, navy, 0, true)
  kit.box(0, 0.095, 2.02, 1.52, 0.19, 0.35, '#93a4ae')

  function windowAt(angle: number, row: number) {
    const y = 0.24 + row * 0.405
    const r = radius(row)
    const x = Math.sin(angle)
    const z = Math.cos(angle)
    kit.box(x * r, y, z * r, 0.58, 0.86, 0.3, navy, angle)
    kit.box(x * (r + 0.15), y, z * (r + 0.15), 0.37, 0.62, 0.045, '#72d8ef', angle)
    kit.box(x * (r + 0.18), y + 0.07, z * (r + 0.18), 0.42, 0.07, 0.055, navy, angle)
    kit.box(x * (r + 0.08), y - 0.44, z * (r + 0.08), 0.74, 0.13, 0.38, '#b7c8ce', angle)
  }
  for (let i = 0; i < 4; i++) {
    windowAt((i * TAU) / 4, 9.5)
    windowAt(((i + 0.5) * TAU) / 4, 12.5)
  }

  // Overhanging gallery with an open, twelve-sided railing around the lantern.
  kit.cylinder(0, 6.79, 0, 1.6, 1.22, 0.18, navy, 16)
  kit.cylinder(0, 6.98, 0, 1.74, 1.74, 0.2, navy, 16)
  kit.cylinder(0, 7.13, 0, 1.67, 1.67, 0.1, ivory, 16)
  for (let i = 0; i < 12; i++) {
    const angle = (i * TAU) / 12
    const next = ((i + 1) * TAU) / 12
    const x = 1.58 * Math.sin(angle)
    const z = 1.58 * Math.cos(angle)
    kit.box(x, 7.49, z, 0.095, 0.69, 0.095, navy, angle)
    kit.beam(x, 7.83, z, 1.58 * Math.sin(next), 7.83, 1.58 * Math.cos(next), 0.105, 0.105, navy)
  }
  kit.cylinder(0, 7.31, 0, 1.08, 1.08, 0.26, red, 12)
  kit.cylinder(0, 7.49, 0, 1.05, 1.05, 0.1, navy, 12)
  kit.cylinder(0, 8.09, 0, 0.96, 0.96, 1.1, '#ffed79', 8)
  kit.cylinder(0, 7.66, 0, 0.97, 0.97, 0.23, gold, 8)
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8
    kit.box(0.96 * Math.sin(angle), 8.09, 0.96 * Math.cos(angle), 0.115, 1.14, 0.13, navy, angle)
  }
  kit.cylinder(0, 8.7, 0, 1.25, 1.25, 0.15, navy, 12)
  kit.cylinder(0, 8.91, 0, 1, 1.26, 0.27, red, 12)
  kit.cylinder(0, 9.2, 0, 0.51, 0.94, 0.31, red, 12)
  kit.cylinder(0, 9.43, 0, 0.4, 0.4, 0.16, navy, 12)
  kit.cylinder(0, 9.89, 0, 0.066, 0.066, 0.8, navy, 8)
  kit.cylinder(0, 10.32, 0, 0.135, 0.135, 0.16, gold, 8)
  kit.box(0.46, 9.99, 0, 0.87, 0.48, 0.105, red)
  kit.box(1.14, 9.9, -0.09, 0.57, 0.43, 0.105, '#cb2526', 0.35)
}

export function camp(kit: Kit) {
  // The front stays open so the padded bedroll is visible between the flaps.
  kit.box(0, 0.09, 0, 4.1, 0.18, 3.2, '#9d4823')
  for (let row = 0; row < 8; row++) {
    const x = 1.77 - row * 0.225
    const y = 0.34 + row * 0.32
    kit.box(0, y, -1.38, 2 * x, 0.32, 0.23, '#c9571b')
    for (const side of [-1, 1]) {
      kit.box(side * x, y, -0.13, 0.56, 0.32, 2.76, row % 2 ? '#ff8514' : '#ff9514')
      kit.box(side * x, y, 1.42, 0.56, 0.32, 0.34, '#ffca25')
    }
  }
  kit.box(0, 2.84, 0, 0.59, 0.2, 3.22, '#ffcf32', 0, true)
  kit.box(0, 2.68, 1.65, 0.24, 0.24, 0.32, timber)
  kit.box(-0.31, 0.29, 0.12, 1.35, 0.22, 2.38, '#045878')
  kit.box(-0.31, 0.46, 0.42, 1.27, 0.16, 1.73, teal)
  kit.box(-0.31, 0.49, -0.77, 1.17, 0.2, 0.53, ivory)
  for (const z of [0.71, 1.06]) {
    kit.box(-0.31, 0.54, z, 1.28, 0.04, 0.15, '#78ede6')
  }

  // Travelling crates and the lantern.
  for (let i = 0; i < 2; i++) {
    const y = i * 0.59
    const w = i ? 0.84 : 1.12
    kit.box(-2.7, y + 0.27, 0.82, w, 0.54, 0.91, i ? '#b94923' : '#c67132')
    kit.box(-2.7, y + 0.52, 0.82, w + 0.04, 0.14, 0.97, i ? red : '#f9a447')
    for (const side of [-1, 1]) {
      kit.box(-2.7 + side * w * 0.32, y + 0.29, 0.82, 0.1, 0.59, 0.99, timber)
    }
    kit.box(-2.7, y + 0.42, 1.32, 0.15, 0.17, 0.08, gold)
  }
  kit.cylinder(-2.7, 1.24, 0.82, 0.24, 0.24, 0.12, navy, 8)
  kit.cylinder(-2.7, 1.47, 0.82, 0.17, 0.19, 0.34, '#ffef80', 8)
  kit.cylinder(-2.7, 1.71, 0.82, 0.12, 0.26, 0.14, navy, 8)
  kit.cylinder(-2.7, 1.81, 0.82, 0.08, 0.08, 0.08, gold, 8)

  const fx = 2.78
  const fz = 1.63
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9
    kit.box(
      fx + 0.64 * Math.sin(a),
      0.12,
      fz + 0.64 * Math.cos(a),
      0.39,
      i % 2 ? 0.27 : 0.31,
      0.32,
      i % 2 ? '#65798e' : '#929da5',
      a,
    )
  }
  for (const side of [-1, 1]) {
    kit.box(fx, 0.25, fz, 0.24, 0.22, 1.18, timber, side * 0.9)
    kit.beam(fx + side * 0.27, 0.38, fz, fx + side * 0.34, 0.8, fz, 0.23, 0.29, '#ff6124')
  }
  kit.box(fx, 0.64, fz, 0.45, 0.73, 0.39, '#ff861d', 0.44)
  kit.box(fx + 0.07, 1.06, fz, 0.22, 0.31, 0.22, '#ffb21a', 0.44)
  kit.box(fx, 0.56, fz + 0.17, 0.28, 0.47, 0.28, '#fff072', 0.44)
}

export function dock(kit: Kit) {
  for (const side of [-1, 1]) {
    kit.box(side * 1.21, -0.29, -3, 0.22, 0.24, 6, timber)
    for (const z of [-0.31, -3, -5.69]) {
      const x = side * 1.59
      kit.cylinder(x, -0.19, z, 0.17, 0.17, 1.55, timber, 10)
      kit.cylinder(x, 0.4, z, 0.19, 0.19, 0.15, '#f4c475', 10)
      kit.cylinder(x, 0.618, z, 0.175, 0.175, 0.075, '#d58e4b', 10)
    }
  }
  const wood = ['#cd8040', '#df9149', '#d88945', '#e29e55']
  for (let i = 0; i < 12; i++) {
    kit.box(0, -0.09, -0.25 - i * 0.5, 3.5, 0.18, 0.49, wood[i % 4], 0, i % 3 === 1)
  }

  // Moored boat. The sail is turned across the deck to catch the breeze.
  const x = -3.5
  const z = -4
  kit.beam(-1.59, 0.35, -5.69, x + 0.59, 0.14, z - 1.13, 0.06, 0.06, '#f4cc93')
  kit.box(x, -0.4, z, 1.18, 0.3, 3.08, navy)
  kit.box(x, -0.18, z, 1.45, 0.25, 3.36, gold)
  kit.box(x, -0.04, z, 1.62, 0.12, 2.98, ivory)
  kit.box(x, 0.04, z, 1.29, 0.11, 2.76, '#d28a49')
  for (const side of [-1, 1]) {
    kit.box(x + side * 0.75, 0.09, z, 0.24, 0.27, 2.61, '#ffcb13')
    kit.box(x, 0.05, z + side * 1.45, 1.48, 0.29, 0.42, '#ffcb13', 0, true)
    kit.box(x, 0.08, z + side * 1.77, 0.95, 0.26, 0.26, gold)
    kit.box(x, 0.2, z + side * 0.78, 1.27, 0.15, 0.37, '#ffd688')
  }
  kit.cylinder(x, 1.88, z, 0.056, 0.079, 3.67, navy, 8)
  const angle = 0.61
  const sail = (offset: number, y: number, w: number, h: number, color: string) => {
    kit.box(x + offset * Math.cos(angle), y, z - offset * Math.sin(angle), w, h, 0.12, color, angle)
  }
  sail(0, 0.52, 2.76, 0.095, timber)
  for (let i = 0; i < 7; i++) {
    const width = 1.2 - i * 0.16
    const y = 0.77 + i * 0.39
    sail(-0.1 - width / 2, y, width, 0.39, i === 1 || i === 2 ? teal : ivory)
    if (i < 5) sail(0.1 + width / 2, y, width, 0.39, i === 1 || i === 2 ? ivory : teal)
  }
  sail(0.33, 3.55, 0.65, 0.27, red)
}
