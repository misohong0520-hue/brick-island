import { safePoint, floorAt, origin, type SiteId } from './terrain'
import { insideWall, type Build, type Cell } from './construction'
import type { Depleted } from './harvest'
import { sheltered } from './survival'

export const nests = [
  { x: -3, z: 1.25 },
  { x: 5.65, z: 9.25 },
  { x: 3, z: -5.8 },
]
export type Encounter = number | SiteId | null
export function distance(a: Cell, b: Cell) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
type Obstacles = { builds: Build[]; depleted: Depleted }
function clear(p: Cell, s: Obstacles) {
  return safePoint(p.x, p.z, s.depleted) && !insideWall(s.builds, p.x, p.z)
}
export function safeZone(p: Cell, builds: Build[]) {
  return distance(p, origin) < 3 || sheltered(builds, p)
}
export function lineClear(a: Cell, b: Cell, s: Obstacles) {
  const steps = Math.ceil(distance(a, b) / 0.22)
  for (let i = 1; i < steps; i++) {
    if (!clear({ x: a.x + ((b.x - a.x) * i) / steps, z: a.z + ((b.z - a.z) * i) / steps }, s)) return false
  }
  return true
}
export function freeNest(home: Cell, s: Obstacles) {
  for (let i = 0; i <= 56; i++) {
    const r = 0.52 * Math.sqrt(i)
    const p = { x: home.x + r * Math.sin(i * 2.4), z: home.z + r * Math.cos(i * 2.4) }
    if (clear(p, s) && !safeZone(p, s.builds)) return p
  }
}
export function advance(p: Cell, to: Cell, stride: number, s: Obstacles) {
  const dir = Math.atan2(to.x - p.x, to.z - p.z)
  for (const side of [0, 0.68, -0.68, 1.22, -1.22]) {
    const x = p.x + Math.sin(dir + side) * stride,
      z = p.z + Math.cos(dir + side) * stride
    if (
      Math.abs(floorAt(x, z) - floorAt(p.x, p.z)) > 0.36 ||
      !clear({ x, z }, s) ||
      safeZone({ x, z }, s.builds)
    )
      continue
    p.x = x
    p.z = z
    return
  }
}
