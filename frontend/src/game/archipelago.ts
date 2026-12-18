export type Zone = 'home' | 'sea' | 'island' | 'cave'
export const guardianPosition = { x: 65, z: -52 }
export const zoneAt = (x: number, z: number): Zone => (x > 40 ? 'cave' : z < -30 ? 'island' : 'home')
export const docks = {
  home: { x: -1, z: -18, launch: -21.6, yaw: 0 },
  island: { x: -1, z: -38, launch: -34.5, yaw: Math.PI },
}
export const veins = [
  { x: -4, z: -46 },
  { x: 4, z: -50 },
  { x: -7, z: -53 },
]
export const trees = [
  [-6, -44, 0.88],
  [4, -44, 1.1],
  [-9, -49, 0.93],
  [7, -49, 0.86],
  [-9, -55, 1.2],
  [8, -54, 1.06],
  [-6, -59, 0.9],
  [4, -58, 1.1],
]
export const islandTiles: { x: number; z: number; height: number; pier: boolean }[] = []
for (let z = -66; z <= -37; z++)
  for (let x = -15; x <= 13; x++) {
    const dx = x + 1,
      dz = z + 52,
      a = Math.atan2(dz, dx)
    const rim = 11.5 + 0.7 * Math.sin(5 * a) + 0.55 * Math.cos(3 * a) - Math.hypot(dx, dz)
    const pier = Math.abs(dx) <= 1 && z >= -42
    if (!pier && rim < 0) continue
    const height = pier || rim < 1.55 || z >= -42 ? 0 : rim < 2.8 || z === -43 ? 0.28 : 0.56
    islandTiles.push({ x, z, height, pier })
  }
export const barriers = [
  { x: -1, z: -55, w: 9, d: 5, h: 7 },
  ...trees.map(([x, z, s]) => ({ x, z, w: 0.8 * s, d: 0.8 * s, h: 5 * s, round: true })),
  ...[-1, 1].flatMap((side) => [
    { x: 65 + side * 8, z: -50, w: 1, d: 17, h: 10 },
    { x: 65, z: -50 + side * 8, w: 17, d: 1, h: 10 },
  ]),
]
export function inHarbor(x: number, z: number) {
  return Math.abs(x + 1) < 2.5 && ((z <= -12.9 && z >= -20) || (z <= -36.5 && z >= -42))
}
export function landing(x: number, z: number) {
  if (Math.hypot(x + 1, z - docks.island.launch) < 3.1) return 'island'
  if (Math.hypot(x + 1, z - docks.home.launch) < 3.1) return 'home'
  return null
}
