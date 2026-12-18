import { limit, type Inventory } from './harvest'
import { sites, type SiteId } from './terrain'
import type { Build } from './construction'

const limits = { item: limit, counter: 2147483647 }
export const quests = [
  { id: 'discover', title: '첫 발자국', goal: '명소 한 곳 발견', xp: 30 },
  { id: 'treasure', title: '섬의 비밀', goal: '보물상자 한 개 열기', xp: 40 },
  { id: 'forge', title: '든든한 동료', goal: '강철 검 제작', xp: 50 },
  { id: 'hunt', title: '집게발 결투', goal: '브릭 게 두 마리 처치', xp: 80 },
  { id: 'home', title: '나만의 보금자리', goal: '바닷가 오두막 설치', xp: 100 },
] as const
export type QuestId = (typeof quests)[number]['id']
export type Gear = 'blade' | 'armor'
export type Adventure = {
  elapsed: number
  health: number
  hunger: number
  food: number
  gems: number
  blade: boolean
  armor: boolean
  xp: number
  kills: number
  opened: SiteId[]
  claimed: QuestId[]
  respawns: number[]
}
export const initialAdventure: Adventure = {
  elapsed: 0,
  health: 100,
  hunger: 100,
  food: 2,
  gems: 0,
  blade: false,
  armor: false,
  xp: 0,
  kills: 0,
  opened: [],
  claimed: [],
  respawns: [0, 0, 0],
}
export function restoreAdventure(raw?: Partial<Adventure>): Adventure {
  const a = { ...initialAdventure }
  if (!raw || typeof raw !== 'object') return a
  const int = (n: unknown, max = limits.counter, min = 0) =>
    typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
  for (const k of ['health', 'hunger', 'food', 'gems', 'elapsed', 'xp', 'kills'] as const) {
    const max =
      k === 'health' || k === 'hunger' ? 100 : k === 'food' || k === 'gems' ? limits.item : limits.counter
    if (int(raw[k], max, k === 'health' ? 1 : 0)) a[k] = raw[k]!
  }
  a.blade = raw.blade === true
  a.armor = raw.armor === true
  a.opened = sites.map((s) => s.id).filter((id) => Array.isArray(raw.opened) && raw.opened.includes(id))
  a.claimed = quests.map((q) => q.id).filter((id) => Array.isArray(raw.claimed) && raw.claimed.includes(id))
  a.respawns = a.respawns.map((_, i) =>
    Array.isArray(raw.respawns) && int(raw.respawns[i]) ? raw.respawns[i] : 0,
  )
  return a
}

// One game day takes four active minutes. The flag is also used by enemy detection.
export function timeOfDay(elapsed: number) {
  const t = elapsed + 100
  const hour = (t % 240) / 10
  return {
    day: Math.floor(t / 240) + 1,
    hour,
    night: hour >= 19 || hour < 6,
    label: String(Math.floor(hour)).padStart(2, '0') + ':' + String((t % 10) * 6).padStart(2, '0'),
  }
}
export function restUntil(a: Adventure) {
  const { hour, night } = timeOfDay(a.elapsed)
  const duration = ((night ? 80 : 200) - Math.round(hour * 10) + 240) % 240
  return {
    ...a,
    elapsed: Math.min(limits.counter, a.elapsed + duration),
    health: Math.min(100, a.health + 35),
    hunger: Math.max(0, a.hunger - 10),
  }
}
export const levelOf = (xp: number) => Math.min(20, 1 + Math.floor(xp / 100))
export const damage = (a: Adventure) => (a.blade ? 34 : 16) + 2 * (levelOf(a.xp) - 1)
export const gain = (a: Adventure, xp: number) => ({ ...a, xp: Math.min(limits.counter, a.xp + xp) })
export function tick(a: Adventure) {
  const elapsed = Math.min(limits.counter, a.elapsed + 1)
  const hunger = elapsed % 4 === 0 ? Math.max(0, a.hunger - 1) : a.hunger
  return { ...a, elapsed, hunger, health: !hunger && elapsed % 4 === 0 ? a.health - 4 : a.health }
}
export function eat(a: Adventure) {
  if (!a.food || (a.health === 100 && a.hunger === 100)) return
  return {
    ...a,
    food: a.food - 1,
    hunger: Math.min(100, a.hunger + 40),
    health: Math.min(100, a.health + 25),
  }
}
export function unlock(a: Adventure, id: SiteId) {
  if (a.opened.includes(id)) return
  return {
    ...gain(a, 30),
    opened: [...a.opened, id],
    gems: Math.min(limits.item, a.gems + 2),
    food: Math.min(limits.item, a.food + 1),
  }
}
export function defeat(a: Adventure, index: number) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > 2 ||
    a.respawns[index] > a.elapsed ||
    a.elapsed >= limits.counter
  )
    return
  const respawns = [...a.respawns]
  respawns[index] = Math.min(limits.counter, a.elapsed + 45)
  return {
    ...gain(a, 35),
    kills: Math.min(limits.counter, a.kills + 1),
    gems: Math.min(limits.item, a.gems + 1),
    respawns,
  }
}
export const equipment = {
  blade: { name: '강철 검', cost: { wood: 2, stone: 2 }, effect: '기본 공격력 16 → 34' },
  armor: { name: '수정 갑옷', cost: { gold: 1, gems: 3 }, effect: '집게 공격 피해 50% 감소' },
} as const
export function forge(adventure: Adventure, inventory: Inventory, gear: Gear) {
  if (adventure[gear]) return
  let gems = adventure.gems
  const bag = { ...inventory }
  for (const [key, count] of Object.entries(equipment[gear].cost)) {
    if (key === 'gems') {
      if (gems < count) return
      gems -= count
    } else {
      const material = key as keyof Inventory
      if (bag[material] < count) return
      bag[material] -= count
    }
  }
  return { adventure: { ...adventure, [gear]: true, gems }, inventory: bag }
}
type Progress = { visited: SiteId[]; builds: Build[]; adventure: Adventure }
export function questProgress(id: QuestId, { visited, builds, adventure: a }: Progress) {
  switch (id) {
    case 'discover':
      return visited.length > 0
    case 'treasure':
      return a.opened.length > 0
    case 'forge':
      return a.blade
    case 'hunt':
      return a.kills >= 2
    case 'home':
      return builds.some((b) => b.kind === 'cabin')
  }
}
export function claim(id: QuestId, state: Progress) {
  const q = quests.find((item) => item.id === id),
    a = state.adventure
  if (!q || a.claimed.includes(id) || !questProgress(id, state)) return
  return { ...gain(a, q.xp), claimed: [...a.claimed, id] }
}
