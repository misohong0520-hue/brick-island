import { limit, materials, type Inventory } from './harvest'
import { blockers, floorAt, isDock, origin, sites } from './terrain'

export const kinds = ['stone', 'plank', 'window', 'roof', 'lamp', 'cabin'] as const
export type PieceKind = (typeof kinds)[number]
type Recipe = { name: string; w: number; d: number; cost: Partial<Inventory>; supports: boolean }
export const recipes: Record<PieceKind, Recipe> = {
  stone: { name: '돌 브릭', w: 1, d: 1, cost: { stone: 1 }, supports: true },
  plank: { name: '목재 브릭', w: 2, d: 1, cost: { wood: 1 }, supports: true },
  window: { name: '창문', w: 2, d: 1, cost: { wood: 1, stone: 1 }, supports: true },
  roof: { name: '경사 지붕', w: 2, d: 1, cost: { leaf: 1 }, supports: false },
  lamp: { name: '황금 램프', w: 1, d: 1, cost: { gold: 1 }, supports: false },
  cabin: { name: '바닷가 오두막', w: 4, d: 3, cost: { wood: 3, stone: 4, leaf: 2 }, supports: false },
}
export type Cell = { x: number; z: number }
// The anchor is always the lowest x,z corner, even after a quarter turn.
export type Build = Cell & { kind: PieceKind; level: number; turn: number }
type Stock = Record<PieceKind, number>
export type Workshop = { stock: Stock; builds: Build[] }
export const emptyWorkshop: Workshop = {
  stock: { stone: 0, plank: 0, window: 0, roof: 0, lamp: 0, cabin: 0 },
  builds: [],
}
export const maxBuilds = 240,
  buildReach = 8
export function missing(kind: PieceKind, inventory: Inventory) {
  return materials.find((m) => inventory[m] < (recipes[kind].cost[m] ?? 0))
}
export function craft(state: Workshop & { inventory: Inventory }, kind: PieceKind) {
  if (state.stock[kind] >= limit || missing(kind, state.inventory)) return
  const inventory = { ...state.inventory }
  for (const m of materials) inventory[m] -= recipes[kind].cost[m] ?? 0
  return { inventory, stock: { ...state.stock, [kind]: state.stock[kind] + 1 } }
}
export function footprint(kind: PieceKind, turn: number) {
  const { w, d } = recipes[kind]
  return turn % 2 ? { w: d, d: w } : { w, d }
}
export function bounds(b: Build) {
  const { w, d } = footprint(b.kind, b.turn)
  return {
    x: b.x + (w - 1) / 2,
    z: b.z + (d - 1) / 2,
    y: floorAt(b.x, b.z) + b.level,
    w,
    d,
    h: b.kind === 'cabin' ? 4.5 : 1,
  }
}
export function covers(b: Build, cell: Cell) {
  const { w, d } = footprint(b.kind, b.turn)
  return cell.x >= b.x && cell.z >= b.z && cell.x < b.x + w && cell.z < b.z + d
}
function overlaps(a: Build, b: Build) {
  const p = bounds(a),
    q = bounds(b)
  return Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.z - q.z) < (p.d + q.d) / 2
}
export function topAt(builds: Build[], cursor: Cell) {
  let top: Build | undefined
  for (const b of builds) if ((!top || b.level > top.level) && covers(b, cursor)) top = b
  return top
}
export function candidate(builds: Build[], kind: PieceKind, turn: number, cursor: Cell): Build {
  const { w, d } = footprint(kind, turn)
  const b = {
    kind,
    turn,
    x: cursor.x - Math.floor((w - 1) / 2),
    z: cursor.z - Math.floor((d - 1) / 2),
    level: 0,
  }
  for (const placed of builds) if (overlaps(b, placed)) b.level = Math.max(b.level, placed.level + 1)
  return b
}
function nearPoint(b: Build, point: Cell) {
  const p = bounds(b)
  return Math.abs(p.x - point.x) < p.w / 2 + 0.38 && Math.abs(p.z - point.z) < p.d / 2 + 0.38
}
export function inRange(b: Build, player: Cell) {
  const p = bounds(b)
  return Math.hypot(p.x - player.x, p.z - player.z) <= buildReach
}
export function placementError(builds: Build[], b: Build, player?: Cell & { safeX: number; safeZ: number }) {
  if (Math.abs(b.x) > 21 || Math.abs(b.z) > 21) return '건축은 본섬에서만 할 수 있어요'
  if (builds.length >= maxBuilds) return '건축물은 최대 240개까지 설치할 수 있어요'
  if (player) {
    if (!inRange(b, player)) return '캐릭터와 더 가까운 칸을 고르세요'
    if (nearPoint(b, player) || nearPoint(b, { x: player.safeX, z: player.safeZ }))
      return '캐릭터가 서 있는 자리예요'
  }
  if (nearPoint(b, origin)) return '시작 지점은 비워 두세요'
  if (b.level >= 6) return '6층까지만 쌓을 수 있어요'
  if (b.kind === 'cabin' && b.level) return '오두막은 평지에 지으세요'
  const { w, d } = footprint(b.kind, b.turn)
  for (let x = b.x; x < b.x + w; x++)
    for (let z = b.z; z < b.z + d; z++) {
      const floor = floorAt(x, z)
      if (floor < 0 || isDock(x, z)) return '섬 안쪽의 땅을 고르세요'
      if (floor !== floorAt(b.x, b.z)) return '평평한 땅을 고르세요'
      if (sites.some((s) => Math.hypot(x - s.tx, z - s.tz) < 1.35)) return '명소 입구는 비워 두세요'
      // A harvested tree or rock will return here after its cooldown.
      const obstacle = blockers.find(
        (o) => Math.abs(x - o.x) < (o.w + 1) / 2 + 0.04 && Math.abs(z - o.z) < (o.d + 1) / 2 + 0.04,
      )
      if (obstacle) return obstacle.resource ? '자원이 자라는 자리예요' : '다른 시설이 있어요'
      const top = topAt(builds, { x, z })
      if (top && !recipes[top.kind].supports) return '이 부품 위에는 쌓을 수 없어요'
      if ((top ? top.level + 1 : 0) !== b.level) return '같은 높이로 받침을 채우세요'
    }
  return ''
}
export function removalError(state: Workshop, b: Build | undefined, player: Cell) {
  if (!b) return '철거할 건축물을 선택하세요'
  if (!inRange(b, player)) return '캐릭터와 더 가까운 칸을 고르세요'
  if (state.stock[b.kind] >= limit) return '보관함이 가득 찼어요'
  if (state.builds.some((other) => other.level > b.level && overlaps(b, other)))
    return '위에 쌓인 부품부터 철거하세요'
  return ''
}

// Cabin collider segments leave a real doorway on the rotated front.
export function solids(b: Build) {
  const p = bounds(b)
  if (b.kind !== 'cabin') return [{ ...p, y: p.y + 0.5 }]
  const part = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    for (let i = 0; i < b.turn; i++) [x, z] = [-z, x]
    return { x: p.x + x, y: p.y + y, z: p.z + z, w: b.turn % 2 ? d : w, h, d: b.turn % 2 ? w : d }
  }
  return [
    part(0, 1.4, -1.375, 4, 2.8, 0.25),
    ...[-1, 1].flatMap((s) => [
      part(s * 1.875, 1.4, 0, 0.25, 2.8, 2.5),
      part(s * 1.4, 1.4, 1.375, 1.2, 2.8, 0.25),
    ]),
    part(0, 3.1, 0, 4, 1.2, 3),
  ]
}
export function insideWall(builds: Build[], x: number, z: number) {
  return builds.some(
    (b) =>
      b.level < 2 &&
      nearPoint(b, { x, z }) &&
      solids(b).some(
        (p) =>
          p.y - p.h / 2 < floorAt(x, z) + 1.95 &&
          Math.abs(p.x - x) < p.w / 2 + 0.35 &&
          Math.abs(p.z - z) < p.d / 2 + 0.35,
      ),
  )
}

export function restoreWorkshop(value: Partial<Workshop>): Workshop {
  const stock = { ...emptyWorkshop.stock }
  for (const k of kinds) {
    const n = value.stock?.[k]
    if (n !== undefined && Number.isInteger(n) && n >= 0 && n <= limit) stock[k] = n
  }
  const builds: Build[] = []
  if (Array.isArray(value.builds)) {
    for (const raw of value.builds.slice(0, maxBuilds)) {
      if (!raw || !kinds.includes(raw.kind)) continue
      const { kind, x, z, turn, level } = raw
      if (
        ![x, z, turn, level].every(Number.isInteger) ||
        Math.abs(x) > 21 ||
        Math.abs(z) > 21 ||
        turn < 0 ||
        turn > 3 ||
        level < 0 ||
        level > 5
      )
        continue
      const b = { kind, x, z, level, turn }
      if (!placementError(builds, b)) builds.push(b)
    }
  }
  return { stock, builds }
}
