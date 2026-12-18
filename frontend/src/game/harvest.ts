export const materials = ['wood', 'stone', 'leaf', 'gold'] as const
export const slots = ['axe', 'pick', ...materials] as const
export type Material = (typeof materials)[number]
export type Tool = 'axe' | 'pick'
export type Item = (typeof slots)[number]
export type Inventory = Record<Material, number>
export type Depleted = Record<string, number>
export type Pack = { inventory: Inventory; depleted: Depleted; selected: number }
export const emptyPack: Pack = {
  inventory: { wood: 0, stone: 0, leaf: 0, gold: 0 },
  depleted: {},
  selected: 0,
}
export const limit = 9999
export const items: Record<Item, { name: string; detail: string }> = {
  axe: { name: '도끼', detail: '야자수를 베어 목재와 야자잎을 모아요.' },
  pick: { name: '곡괭이', detail: '바위와 황금 블록을 깨서 자원을 모아요.' },
  wood: { name: '목재', detail: '야자수 한 그루에서 목재 3개를 얻어요.' },
  stone: { name: '돌', detail: '회색 바위를 깨면 돌 4개가 나와요.' },
  leaf: { name: '야자잎', detail: '야자수 한 그루에서 야자잎 2개를 얻어요.' },
  gold: { name: '황금 브릭', detail: '반짝이는 황금 블록을 깨면 1개를 얻어요.' },
}

interface Source {
  name: string
  tool: Tool
  hits: number
  seconds: number
  drops: Partial<Inventory>
}
export const sources = {
  tree: { name: '야자수', tool: 'axe', hits: 3, seconds: 45, drops: { wood: 3, leaf: 2 } },
  rock: { name: '바위', tool: 'pick', hits: 3, seconds: 45, drops: { stone: 4 } },
  cache: { name: '황금 블록', tool: 'pick', hits: 2, seconds: 90, drops: { gold: 1 } },
} as const satisfies Record<string, Source>
export type Kind = keyof typeof sources
export interface Resource {
  id: string
  kind: Kind
  x: number
  z: number
  scale: number
}
export const reach = 2.55

export function matched(kind: Kind, slot: number) {
  return slots[slot] in sources[kind].drops
}
export function nearest(nodes: Resource[], depleted: Depleted, x: number, z: number) {
  let best: Resource | null = null
  let distance = reach
  for (const node of nodes) {
    if (depleted[node.id]) continue
    const d = Math.hypot(x - node.x, z - node.z)
    if (d <= distance) {
      distance = d
      best = node
    }
  }
  return best
}

// A break and its inventory change always belong to one checkpoint.
export function collect(pack: Pack, node: Resource, now: number) {
  if (pack.depleted[node.id]) return
  const inventory = { ...pack.inventory },
    received: Partial<Inventory> = {}
  const drops: Partial<Inventory> = sources[node.kind].drops
  for (const key of materials) {
    const count = Math.min(limit - inventory[key], drops[key] ?? 0)
    if (count > 0) {
      inventory[key] += count
      received[key] = count
    }
  }
  if (!Object.keys(received).length) return
  const depleted = { ...pack.depleted, [node.id]: now + sources[node.kind].seconds * 1000 }
  return { inventory, depleted, received }
}

export function regrow(nodes: Resource[], depleted: Depleted, x: number, z: number, now: number) {
  let next = depleted
  for (const node of nodes) {
    const when = depleted[node.id]
    if (!when || when > now || Math.hypot(node.x - x, node.z - z) < 1.9) continue
    if (next === depleted) next = { ...depleted }
    delete next[node.id]
  }
  return next
}
export function restorePack(
  value: Partial<Pack>,
  nodes: Resource[],
  now: number,
  x: number,
  z: number,
): Pack {
  const inventory = { ...emptyPack.inventory }
  for (const k of materials) {
    const n = value.inventory?.[k]
    if (n !== undefined && Number.isInteger(n) && n >= 0 && n <= limit) inventory[k] = n
  }
  const depleted: Depleted = {}
  for (const node of nodes) {
    const n = value.depleted?.[node.id]
    if (n !== undefined && Number.isSafeInteger(n) && n > 0) depleted[node.id] = n
  }
  const n = value.selected
  return {
    inventory,
    depleted: regrow(nodes, depleted, x, z, now),
    selected: n !== undefined && Number.isInteger(n) && n >= 0 && n < slots.length ? n : 0,
  }
}
