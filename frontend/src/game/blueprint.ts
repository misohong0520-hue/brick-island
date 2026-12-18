import {
  buildReach,
  covers,
  emptyWorkshop,
  footprint,
  kinds,
  maxBuilds,
  placementError,
  recipes,
  type Build,
  type Cell,
  type Workshop,
} from './construction'
import { emptyPack, materials, type Inventory } from './harvest'
import { floorAt, origin, palms, safePoint, tiles } from './terrain'

export type Blueprint = { title: string; site: 'nearby' | 'palm' | 'coast'; parts: Build[] }
type Supplies = Workshop & { inventory: Inventory }
type Player = Cell & { safeX: number; safeZ: number }

// The two cells just outside a cabin's central door rotate with its front.
function entrance({ x, z, turn }: Build): Cell[] {
  return [1, 2].map((i) =>
    turn % 2 ? { x: x + (turn === 1 ? -1 : 3), z: z + i } : { x: x + i, z: z + (turn === 0 ? 3 : -1) },
  )
}

function occupied(builds: Build[], cell: Cell) {
  return builds.some((b) => b.level === 0 && covers(b, cell))
}

// Validate the relative grid independently from the island and from the server.
export function parseBlueprint(raw: unknown): Blueprint | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).length !== 3) return
  const { title, site, parts: values } = raw as Partial<Blueprint>
  if (typeof title !== 'string' || !/^[가-힣0-9 ]{1,24}$/.test(title) || !/[가-힣]/.test(title)) return
  if (site !== 'nearby' && site !== 'palm' && site !== 'coast') return
  if (!Array.isArray(values) || !values.length || values.length > 32) return
  const parts: Build[] = []
  let cabin: Build | undefined
  for (const value of values) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 5) return
    const { kind, x, z, level, turn } = value
    if (!kinds.includes(kind) || ![x, z, level, turn].every(Number.isInteger)) return
    if (turn < 0 || turn > 3 || level < 0 || level > 5 || x < 0 || z < 0) return
    const { w, d } = footprint(kind, turn)
    if (x + w > 6 || z + d > 6) return
    const part = { kind, x, z, level, turn }
    if (kind === 'cabin') {
      if (cabin || level !== 0) return
      cabin = part
    }
    parts.push(part)
  }
  if (cabin && entrance(cabin).some((cell) => occupied(parts, cell))) return
  parts.sort((a, b) => a.level - b.level)
  // Each cell records the only valid next level, or -1 for a closed stack.
  const heights = new Int8Array(36)
  for (const part of parts) {
    const { w, d } = footprint(part.kind, part.turn)
    for (let x = part.x; x < part.x + w; x++)
      for (let z = part.z; z < part.z + d; z++) {
        const i = z * 6 + x
        if (heights[i] !== part.level) return
        heights[i] = recipes[part.kind].supports ? part.level + 1 : -1
      }
  }
  return { title: title.trim(), site, parts }
}

export function projectBlueprint(design: Blueprint, cursor: Cell, turn: number): Build[] {
  // Include the depth when rotating a rectangle around its lowest x,z corner.
  const quarter = ((turn % 4) + 4) % 4
  let left = Infinity,
    right = -Infinity,
    back = Infinity,
    front = -Infinity
  const parts = design.parts.map((b) => {
    let { x, z } = b
    let { w, d } = footprint(b.kind, b.turn)
    for (let i = 0; i < quarter; i++) [x, z, w, d] = [-z - d + 1, x, d, w]
    left = Math.min(left, x)
    right = Math.max(right, x + w - 1)
    back = Math.min(back, z)
    front = Math.max(front, z + d - 1)
    return { ...b, x, z, turn: (b.turn + quarter) % 4 }
  })
  const dx = cursor.x - Math.floor((left + right) / 2)
  const dz = cursor.z - Math.floor((back + front) / 2)
  for (const part of parts) {
    part.x += dx
    part.z += dz
  }
  return parts
}

function lot(parts: Build[]) {
  let left = Infinity,
    right = -Infinity,
    back = Infinity,
    front = -Infinity
  for (const b of parts) {
    if (b.level) continue
    const { w, d } = footprint(b.kind, b.turn)
    left = Math.min(left, b.x)
    right = Math.max(right, b.x + w - 1)
    back = Math.min(back, b.z)
    front = Math.max(front, b.z + d - 1)
  }
  return { left, right, back, front }
}

function placementReason(parts: Build[], existing: Build[], player: Player) {
  if (existing.length + parts.length > maxBuilds) return `건축물은 최대 ${maxBuilds}개까지 설치할 수 있어요`
  const ground = floorAt(parts[0].x, parts[0].z)
  const builds = [...existing]
  for (const part of parts) {
    const error = placementError(builds, part, player)
    if (error) return error
    if (floorAt(part.x, part.z) !== ground) return '설계도 전체가 평평한 땅에 있어야 해요'
    builds.push(part)
  }
  const cabin = parts.find((p) => p.kind === 'cabin')
  if (
    cabin &&
    entrance(cabin).some(
      ({ x, z }) => !safePoint(x, z) || Math.abs(floorAt(x, z) - ground) > 0.36 || occupied(builds, { x, z }),
    )
  )
    return '오두막 앞에 드나들 자리를 남겨 주세요'
  for (const old of existing)
    if (old.kind === 'cabin' && entrance(old).some((cell) => occupied(parts, cell)))
      return '기존 오두막 입구를 비워 주세요'
  // Even when none of the individual walls touches the player, a full ring could trap them.
  const { left, right, back, front } = lot(parts)
  const enclosed = (x: number, z: number) => x > left && x < right && z > back && z < front
  if (enclosed(player.x, player.z) || enclosed(player.safeX, player.safeZ) || enclosed(origin.x, origin.z))
    return '캐릭터와 시작 지점이 건물 밖에 오도록 옮겨 주세요'
  return ''
}

// A preview is pure. Re-run against the current state on confirmation and
// commit only next, so a failure cannot partially place or consume anything.
export function inspectBlueprint(
  design: Blueprint,
  cursor: Cell,
  turn: number,
  state: Supplies,
  player: Player,
) {
  const parts = projectBlueprint(design, cursor, turn)
  const reason =
    parts.length && [cursor.x, cursor.z, turn].every(Number.isInteger)
      ? placementReason(parts, state.builds, player)
      : '건축할 칸을 다시 선택하세요'
  const cost = { ...emptyPack.inventory }
  const used = { ...emptyWorkshop.stock }
  const stock = { ...state.stock }
  for (const { kind } of parts) {
    if (stock[kind] > 0) {
      stock[kind]--
      used[kind]++
    } else {
      for (const item of materials) cost[item] += recipes[kind].cost[item] ?? 0
    }
  }
  const inventory = { ...state.inventory }
  const shortfall = { ...emptyPack.inventory }
  for (const item of materials) {
    inventory[item] -= cost[item]
    shortfall[item] = Math.max(0, -inventory[item])
  }
  const next =
    reason || materials.some((item) => shortfall[item] > 0)
      ? undefined
      : { inventory, stock, builds: [...state.builds, ...parts] }
  return { parts, reason, cost, used, shortfall, next }
}

const beaches = tiles.filter((t) => t.beach)
const trees = palms.map(([x, z]) => ({ x, z }))

export function locateBlueprint(design: Blueprint, state: Supplies, player: Player, yaw: number) {
  const preferred = design.site === 'palm' ? trees : design.site === 'coast' ? beaches : []
  const ideal = { x: player.x + Math.sin(yaw) * 3.9, z: player.z - Math.cos(yaw) * 3.9 }
  const turn = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4
  const candidates = tiles
    .filter(({ x, z }) => Math.hypot(x - player.x, z - player.z) <= buildReach + 1)
    .map(({ x, z }) => {
      const distance = Math.hypot(x - ideal.x, z - ideal.z)
      const proximity = preferred.length ? Math.min(...preferred.map((p) => Math.hypot(x - p.x, z - p.z))) : 0
      return { cursor: { x, z }, score: distance + 5 * proximity }
    })
    .sort((a, b) => a.score - b.score)
  if (state.builds.length + design.parts.length <= maxBuilds) {
    let fallback: { cursor: Cell; turn: number } | undefined
    for (const { cursor } of candidates)
      for (const delta of [0, 1, 3, 2]) {
        const facing = (turn + delta) % 4
        const parts = projectBlueprint(design, cursor, facing)
        if (placementReason(parts, state.builds, player)) continue
        // Prefer open courtyards, so a tree or resource won't stand between the walls.
        fallback ??= { cursor, turn: facing }
        const { left, right, back, front } = lot(parts)
        let clear = true
        for (let x = left; x <= right && clear; x++)
          for (let z = back; z <= front && clear; z++)
            clear = safePoint(x, z) && !occupied(state.builds, { x, z })
        if (clear) return { cursor, turn: facing }
      }
    if (fallback) return fallback
  }
  return { cursor: candidates[0]?.cursor ?? { x: Math.round(ideal.x), z: Math.round(ideal.z) }, turn }
}
