import { Group } from 'three'
import { Bricks, type Kit } from './kit'

const sides = [-1, 1]
const ink = '#142440'
const rubber = '#171827'
const nickel = '#adc6d8'
const steel = '#49577a'
const ivory = '#fff8df'
const light = '#fffca7'
const orange = '#ff6513'
const amber = '#ffbd0d'
const red = '#f02724'
const mint = '#00d2bb'
const teal = '#007da4'

// Both cockpits share a hip pivot at (0, .84, -.1) and foot deck at y=.42.
function cockpit(k: Kit, trim: string) {
  k.box(0, 0.5, -0.15, 0.65, 0.16, 0.46, steel)
  k.box(0, 0.64, -0.13, 0.8, 0.12, 0.51, ink)
  k.box(0, 0.94, -0.45, 0.79, 0.77, 0.17, ink)
  k.box(0, 1.32, -0.45, 0.54, 0.19, 0.18, steel)
  k.box(0, 1.335, -0.36, 0.42, 0.09, 0.04, trim)
  for (const side of sides) {
    k.box(side * 0.36, 0.95, -0.385, 0.083, 0.67, 0.135, trim)
    k.box(side * 0.15, 0.442, 0.32, 0.21, 0.044, 0.19, rubber)
    k.box(side * 0.28, 1.04, 0.492, 0.12, 0.06, 0.065, side > 0 ? red : mint)
  }
  k.box(0, 0.86, 0.59, 0.94, 0.34, 0.18, ink)
  k.box(0, 1.04, 0.57, 0.47, 0.12, 0.155, steel)
  k.box(0, 1.045, 0.48, 0.31, 0.075, 0.03, '#4aebff')
  k.beam(0, 0.96, 0.59, 0, 1.19, 0.33, 0.104, 0.104, steel)
  k.box(0, 1.19, 0.33, 0.64, 0.061, 0.064, nickel)
  k.box(0, 1.19, 0.33, 0.17, 0.134, 0.084, ink)
  k.box(0, 1.19, 0.282, 0.065, 0.064, 0.024, trim)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const b = a + Math.PI / 6
    k.beam(
      0.32 * Math.cos(a), 1.19 + Math.sin(a) * 0.24, 0.33 + Math.sin(a) * 0.1,
      0.32 * Math.cos(b), 1.19 + Math.sin(b) * 0.24, 0.33 + Math.sin(b) * 0.1,
      0.072, 0.07, i === 2 || i === 3 ? trim : rubber,
    )
  }
}

function wheel(side: number, z: number) {
  const set = new Bricks()
  const k = set.at()
  k.cylinder(0, 0, 0, 0.345, 0.345, 0.305, rubber, 16)
  k.cylinder(0, 0.15, 0, 0.283, 0.283, 0.036, '#26283a', 16)
  k.cylinder(0, 0.167, 0, 0.223, 0.223, 0.025, amber, 16)
  k.cylinder(0, 0.18, 0, 0.172, 0.172, 0.023, steel, 16)
  k.cylinder(0, 0.2, 0, 0.081, 0.081, 0.052, orange, 16)
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * i) / 8
    const x = Math.sin(angle)
    const d = Math.cos(angle)
    k.box(x * 0.35, 0, d * 0.35, 0.084, 0.34, 0.056, '#272936', angle)
    if (i % 2 === 0) k.box(x * 0.134, 0.193, d * 0.134, 0.045, 0.024, 0.079, nickel, angle)
  }
  // Rotate the cylindrical kit pieces, leaving a local X axle on the parent.
  const rim = set.finish()
  rim.rotation.z = (-side * Math.PI) / 2
  const axle = new Group()
  axle.name = 'wheel'
  axle.position.set(side * 0.574, 0.38, z)
  axle.add(rim)
  return axle
}

function buggy() {
  const set = new Bricks()
  const k = set.at()
  k.box(0, 0.33, 0, 0.8, 0.18, 2.17, ink)
  k.box(0, 0.58, -0.835, 0.8, 0.38, 0.62, orange)
  k.box(0, 0.57, 0.819, 0.8, 0.31, 0.56, orange)
  cockpit(k, amber)
  for (const side of sides) {
    // Side sills, armoured arches and the roll cage.
    k.box(side * 0.54, 0.45, 0, 0.31, 0.14, 0.69, orange)
    k.box(side * 0.555, 0.56, 0, 0.27, 0.09, 0.65, amber)
    k.box(side * 0.687, 0.48, 0, 0.044, 0.19, 0.27, ivory)
    k.beam(side * 0.716, 0.41, -0.048, side * 0.716, 0.55, 0.03, 0.025, 0.068, ink)
    k.beam(side * 0.567, 0.55, -0.28, side * 0.567, 0.95, 0.548, 0.085, 0.085, ink)
    k.beam(side * 0.514, 0.81, -0.95, side * 0.514, 1.54, -0.535, 0.093, 0.1, nickel)
    k.box(side * 0.514, 1.14, -0.53, 0.11, 0.94, 0.11, ink)
    for (const z of [-0.74, 0.74]) {
      k.box(side * 0.578, 0.824, z, 0.44, 0.09, 0.57, ink)
      k.box(side * 0.55, 0.897, z, 0.46, 0.084, 0.52, orange)
      k.cylinder(side * 0.599, 0.966, z, 0.11, 0.11, 0.06, orange)
      for (const end of sides) {
        k.beam(
          side * 0.578, 0.83, z + 0.255 * end, side * 0.578, 0.664, z + 0.395 * end,
          0.442, 0.08, ink,
        )
      }
    }
    // Headlamps, tow eyes, twin exhausts and brake lights.
    k.box(side * 0.307, 0.673, 1.11, 0.21, 0.23, 0.09, ink)
    k.box(side * 0.307, 0.685, 1.163, 0.147, 0.14, 0.043, light)
    k.box(side * 0.24, 0.325, 1.175, 0.078, 0.12, 0.085, red)
    k.box(side * 0.264, 0.7, -1.149, 0.21, 0.134, 0.05, red)
    k.box(side * 0.264, 0.729, -1.177, 0.155, 0.036, 0.02, '#ff9165')
    k.box(side * 0.26, 0.398, -1.158, 0.158, 0.154, 0.17, nickel)
    k.box(side * 0.26, 0.398, -1.244, 0.103, 0.098, 0.012, rubber)
    k.box(side * 0.365, 0.903, -1.031, 0.091, 0.38, 0.11, ink)
  }
  k.box(0, 0.429, 1.166, 1.01, 0.155, 0.16, steel)
  k.box(0, 0.447, 1.22, 0.62, 0.07, 0.06, nickel)
  k.box(0, 0.625, 1.112, 0.398, 0.205, 0.056, ink)
  for (let i = -2; i <= 2; i++) k.box(i * 0.071, 0.622, 1.148, 0.029, 0.137, 0.02, nickel)
  k.box(0, 0.781, 0.81, 0.815, 0.117, 0.597, amber)
  k.box(0, 0.84, 0.82, 0.236, 0.035, 0.569, ivory)
  k.box(0, 0.925, 0.682, 0.43, 0.102, 0.21, orange)
  k.box(0, 0.917, 0.794, 0.31, 0.055, 0.024, ink)
  k.box(0, 0.555, -1.15, 0.87, 0.092, 0.11, steel)
  for (let i = -2; i <= 2; i++) k.box(i * 0.105, 0.819, -0.789, 0.065, 0.135, 0.39, steel)
  k.box(0, 1.085, -1.045, 1.415, 0.089, 0.287, amber)
  k.box(0, 1.085, -1.188, 1.415, 0.088, 0.026, orange)
  k.box(0, 1.564, -0.53, 1.15, 0.109, 0.12, ink)
  for (const x of [-0.41, -0.145, 0.145, 0.41]) {
    k.box(x, 1.692, -0.53, 0.237, 0.182, 0.106, ink)
    k.box(x, 1.692, -0.463, 0.174, 0.116, 0.037, light)
  }
  const group = set.finish()
  for (const side of sides) for (const z of [-0.74, 0.74]) group.add(wheel(side, z))
  return group
}

function speedboat() {
  const set = new Bricks()
  const k = set.at()
  // The successive coloured plates narrow toward the water and the bow.
  for (const [y, h, w, z, paint] of [
    [-0.095, 0.23, 1.46, 1.42, ink],
    [0.083, 0.126, 1.71, 1.61, teal],
    [0.197, 0.102, 1.87, 1.72, orange],
    [0.334, 0.172, 1.98, 1.8, ivory],
  ] as const) {
    k.box(0, y, -0.46, w, h, 2.16, paint)
    const step = (z - 0.62) / 5
    for (let i = 0; i < 5; i++) {
      k.box(0, y, 0.62 + (i + 0.5) * step, w * (0.95 - 0.155 * i), h, step, paint)
    }
  }
  cockpit(k, mint)
  for (const side of sides) {
    k.box(side * 0.861, 0.526, -0.436, 0.334, 0.212, 2.227, mint)
    k.box(side * 0.866, 0.677, -0.436, 0.368, 0.09, 2.27, ivory)
    k.box(side * 1.03, 0.517, -0.58, 0.035, 0.078, 1.082, teal)
    k.box(side * 1.034, 0.519, 0.35, 0.029, 0.087, 0.35, ivory)
    k.box(side * 1.04, 0.665, -0.627, 0.025, 0.062, 1.02, ink)
    for (const z of [-1.309, -0.929, 0.5]) k.cylinder(side * 0.855, 0.76, z, 0.111, 0.111, 0.082, ivory)
    k.box(side * 0.855, 0.78, 0.255, 0.16, 0.103, 0.16, side < 0 ? mint : red)
    k.box(side * 0.648, 0.619, 1.139, 0.24, 0.202, 1.19, ivory, -side * 0.485)
    k.box(side * 0.648, 0.731, 1.139, 0.212, 0.047, 1.19, mint, -side * 0.485)
    // A pair of flared windshield wings and aluminium frames.
    k.box(side * 0.625, 0.893, 0.505, 0.088, 0.341, 0.52, teal, -side * 0.5)
    k.box(side * 0.625, 1.01, 0.51, 0.104, 0.145, 0.51, '#62e5fa', -side * 0.5)
    k.box(side * 0.625, 1.099, 0.51, 0.118, 0.049, 0.51, nickel, -side * 0.5)
    k.box(side * 0.515, 0.845, -1.137, 0.18, 0.561, 0.16, teal)
    k.box(side * 0.51, 1.101, -1.135, 0.212, 0.089, 0.216, ivory)
  }
  k.box(0, 0.54, 0.86, 1.55, 0.24, 0.703, mint)
  k.box(0, 0.54, 1.36, 1.028, 0.24, 0.34, mint)
  k.box(0, 0.54, 1.639, 0.688, 0.24, 0.278, mint)
  k.box(0, 0.658, 1.167, 0.39, 0.062, 1.261, ivory)
  k.box(0, 0.697, 1.167, 0.18, 0.04, 1.247, orange)
  k.box(0, 0.764, 1.638, 0.5, 0.084, 0.14, steel)
  k.box(0, 0.774, 0.676, 1.362, 0.231, 0.285, ivory)
  k.box(0, 0.944, 0.724, 1.074, 0.215, 0.103, teal)
  k.box(0, 1.065, 0.71, 1.062, 0.108, 0.095, '#62e5fa')
  k.box(0, 1.125, 0.708, 1.132, 0.046, 0.104, nickel)
  // Stern deck, outboard motor, life ring and a two-tone pennant.
  k.box(0, 0.52, -1.095, 1.454, 0.193, 0.872, teal)
  for (let i = 0; i < 5; i++) k.box(0, 0.629, -0.749 - i * 0.167, 1.374, 0.078, 0.157, '#e8934a')
  k.box(0, 0.317, -1.623, 0.36, 0.88, 0.28, steel)
  k.box(0, 0.719, -1.58, 0.588, 0.448, 0.423, ink)
  k.box(0, 0.705, -1.58, 0.602, 0.075, 0.437, orange)
  k.box(0, 0.942, -1.58, 0.493, 0.096, 0.351, steel)
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    k.box(0.32 * Math.sin(a), 0.776, -1 + 0.32 * Math.cos(a), 0.188, 0.187, 0.18, i % 3 ? orange : ivory, a)
  }
  k.cylinder(0.77, 1.221, -1.158, 0.035, 0.035, 1.091, nickel)
  k.cylinder(0.77, 1.797, -1.158, 0.063, 0.063, 0.079, amber)
  k.box(0.77, 1.561, -1.297, 0.057, 0.35, 0.303, orange)
  k.box(0.77, 1.586, -1.42, 0.067, 0.094, 0.54, ivory)
  k.box(0.77, 1.572, -1.544, 0.059, 0.246, 0.2, orange)
  return set.finish()
}

export function makeVehicle(kind: 'car' | 'boat'): Group {
  return kind === 'car' ? buggy() : speedboat()
}
