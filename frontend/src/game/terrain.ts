import type { Depleted, Resource } from './harvest'
import { barriers, islandTiles } from './archipelago'
// One world unit is the width of a two-stud brick. +X east, -Z north.
export const origin = { x: 0, z: 7.75 }
export const sites = [
  { id: 'camp', name: '야영지', x: -9, z: -3, tx: -8.6, tz: -0.6 },
  { id: 'dock', name: '선착장', x: -1, z: -13.5, tx: -1, tz: -15 },
  { id: 'lighthouse', name: '등대', x: 8, z: -8, tx: 8, tz: -5.25 },
] as const
export type SiteId = (typeof sites)[number]['id']
// Treasure stays within the protected approaches to the three landmarks.
export const chests = [
  { id: 'camp', x: -8, z: 0.13 },
  { id: 'dock', x: -2, z: -15 },
  { id: 'lighthouse', x: 9, z: -5 },
] as const
export const sea = -0.42
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function isDock(x: number, z: number) {
  return Math.abs(x + 1) <= 1.75 && z >= -19.5 && z <= -13.5
}
function distanceToPath(x: number, z: number) {
  const bend = z >= 4 ? Math.sin((10 - z) * 0.43) * 1.15 : 0.63
  const center = z >= 4 ? bend : Math.max(-1, bend + (z - 4) * 0.24)
  const camp = Math.abs(z - (4 + (x - 0.6) * 0.49)) * 0.9
  const tower = Math.abs(z - (4 - (x - 0.6) * 1.22)) * 0.65
  return Math.min(
    z < 13 ? Math.abs(x - center) : 10,
    x < 1 && x > -10 ? camp : 10,
    x > 0 && x < 9 ? tower : 10,
  )
}
function tile(x: number, z: number) {
  const angle = Math.atan2(z, x)
  const edge = 16.3 + 1.12 * Math.sin(3 * angle) + 1.1 * Math.cos(5 * angle) - 0.6 * Math.sin(7 * angle)
  const rim = edge - Math.hypot(x * 0.96, z * 1.03)
  const pier = Math.abs(x + 1) < 3 && z <= -11
  if (pier ? z < -13 : rim < 0) return
  const path = distanceToPath(x, z) < (z > 2 ? 1.82 : 1.21)
  const hill = Math.hypot(x - 8, z + 8)
  const height = pier
    ? 0
    : Math.abs(x + 1) < 3 && z === -10
      ? 0.28
      : Math.max(
          rim < 2.2 ? 0 : rim < 3.3 ? 0.28 : 0.56,
          hill < 3.6
            ? 2.24
            : hill < 4.6
              ? 1.96
              : hill < 5.6
                ? 1.68
                : hill < 6.6
                  ? 1.4
                  : hill < 7.6
                    ? 1.12
                    : hill < 8.6
                      ? 0.84
                      : 0,
        )
  return { x, z, height, path, beach: height === 0 }
}
export type Tile = NonNullable<ReturnType<typeof tile>>
export const tiles: Tile[] = []
const terrain = new Map<number, Tile>()
const key = (x: number, z: number) => x * 100 + z
for (let z = -21; z <= 21; z++)
  for (let x = -21; x <= 21; x++) {
    const t = tile(x, z)
    if (t) {
      tiles.push(t)
      terrain.set(key(x, z), t)
    }
  }
const remoteTerrain = new Map(islandTiles.map((t) => [key(t.x, t.z), t]))
export function floorAt(x: number, z: number) {
  if (isDock(x, z)) return 0
  if (Math.abs(x - 65) <= 8.5 && Math.abs(z + 50) <= 8.5) return 0
  if (z >= -67 && z <= -36 && Math.abs(x) <= 16)
    return remoteTerrain.get(key(Math.round(x), Math.round(z)))?.height ?? -3
  if (Math.abs(z) > 22 || Math.abs(x) > 22) return -3
  return terrain.get(key(Math.round(x), Math.round(z)))?.height ?? -3
}
export const palms = [
  [-6.85, 6.1, 1.11],
  [7.4, 5.3, 0.97],
  [9, 6.4, 0.75],
  [-8, 10, 0.82],
  [-12, 1, 0.86],
  [-11.8, -6, 0.92],
  [-5.6, -7.9, 0.87],
  [3, -10.4, 0.71],
  [12, -3, 1.04],
  [11, 1.7, 0.88],
  [-13, 4.7, 1.1],
  [7, 12.7, 0.76],
  [-6, 14, 0.88],
  [12, -7, 0.75],
].filter(([x, z]) => floorAt(x, z) >= 0)
export const boulders = [
  [-4.1, 3, 0.69],
  [5, 5.7, 0.81],
  [-10, 6, 0.95],
  [-13, -3, 0.9],
  [6.4, -1, 0.84],
  [1.8, -8.4, 0.75],
  [11.5, 4, 1.1],
  [-6, -9, 0.8],
  [-7, 11, 0.55],
  [-11, 1, 0.5],
  [9, 10, 1.05],
].filter(([x, z]) => floorAt(x, z) >= 0)
export interface Blocker {
  x: number
  z: number
  w: number
  d: number
  h: number
  round?: boolean
  resource?: string
}
// Indices are stable checkpoint IDs. Append new sources without renumbering existing ones.
const caches = [
  [-1.8, 6.35, 1],
  [-9.4, -8.2, 0.94],
  [9, 1.8, 0.94],
  [2.2, -12.2, 0.9],
  [4.5, 13.2, 0.9],
]
export const resources: Resource[] = [
  ...palms.map(([x, z, scale], i) => ({ x, z, scale, id: 'tree-' + i, kind: 'tree' as const })),
  ...boulders.map(([x, z, scale], i) => ({ x, z, scale, id: 'rock-' + i, kind: 'rock' as const })),
  ...caches.map(([x, z, scale], i) => ({ x, z, scale, id: 'cache-' + i, kind: 'cache' as const })),
]
export const chestBounds = chests.map(({ x, z }) => ({ x, z, w: 0.9, d: 0.64, h: 0.86 }))
export const blockers: Blocker[] = [
  ...barriers,
  ...chestBounds,
  { x: 3.26, z: 3.8, w: 0.26, d: 0.26, h: 1.8 },
  { x: 8, z: -8, w: 4.04, d: 4.04, h: 10, round: true },
  { x: -9, z: -3, w: 4.16, d: 3.2, h: 2.9 },
  { x: -11.7, z: -2.18, w: 1.15, d: 1, h: 1.65 },
  { x: -6.22, z: -1.37, w: 1.58, d: 1.58, h: 0.76, round: true },
  ...[-0.31, -3, -5.69].flatMap((dz) =>
    [-1.59, 1.59].map((dx) => ({ x: -1 + dx, z: -13.5 + dz, w: 0.34, d: 0.34, h: 0.84 })),
  ),
  ...resources.map(({ kind, x, z, scale: s, id: resource }) => {
    const size = kind === 'tree' ? 0.8 : kind === 'rock' ? 1.3 : 1.38
    const h = kind === 'tree' ? 5 : kind === 'rock' ? 1.18 : 1.25
    return { x, z, w: size * s, d: size * s, h: h * s, round: kind === 'tree', resource }
  }),
]
// Combine contiguous, level floor tiles into rectangles for the physics world.
export function groundBoxes(remote = false) {
  const source = remote ? remoteTerrain : terrain
  const boxes: Blocker[] = []
  const seen = new Set<number>()
  for (const { x, z, height } of source.values()) {
    const match = (i: number, j: number) => !seen.has(key(i, j)) && source.get(key(i, j))?.height === height
    if (!match(x, z)) continue
    let w = 1,
      d = 1
    while (match(x + w, z)) w++
    rows: while (true) {
      for (let i = 0; i < w; i++) if (!match(x + i, z + d)) break rows
      d++
    }
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) seen.add(key(x + i, z + j))
    boxes.push({ x: x + (w - 1) / 2, z: z + (d - 1) / 2, w, d, h: height + 1 })
  }
  boxes.push(remote ? { x: 65, z: -50, w: 17, d: 17, h: 1 } : { x: -1, z: -16.5, w: 3.5, d: 6, h: 1 })
  return boxes
}
export function safePoint(x: number, z: number, depleted: Depleted = {}) {
  return (
    floorAt(x, z) >= 0 &&
    !blockers.some(
      (b) =>
        !(b.resource && depleted[b.resource]) &&
        (b.round
          ? Math.hypot(x - b.x, z - b.z) < b.w / 2 + 0.355
          : Math.abs(x - b.x) < b.w / 2 + 0.355 && Math.abs(z - b.z) < b.d / 2 + 0.355),
    )
  )
}
