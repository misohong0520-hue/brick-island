import { damage, gain, type Adventure, type Gear } from './adventure'
import { limit, materials, type Inventory } from './harvest'

export const initialVoyage = {
  car: false,
  boat: false,
  discovered: false,
  cleared: false,
  relics: 0,
  bladeRank: 0,
  armorRank: 0,
  veins: [0, 0, 0],
  bossReady: 0,
}
export type Voyage = typeof initialVoyage
export type Vehicle = 'car' | 'boat'
export const bossMax = 200
const maxTime = 2147483647
export const recipes: Record<Vehicle, { name: string; cost: Partial<Inventory> }> = {
  boat: { name: '브릭 보트', cost: { wood: 3, leaf: 2 } },
  car: { name: '브릭 버기', cost: { wood: 2, stone: 3, gold: 1 } },
}
export function restoreVoyage(raw?: Partial<Voyage>): Voyage {
  const int = (n: unknown, max = maxTime) =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max ? n : 0
  return {
    car: raw?.car === true,
    boat: raw?.boat === true,
    discovered: raw?.discovered === true,
    cleared: raw?.cleared === true,
    relics: int(raw?.relics, limit),
    bladeRank: int(raw?.bladeRank, 3),
    armorRank: int(raw?.armorRank, 3),
    veins: initialVoyage.veins.map((_, i) => (Array.isArray(raw?.veins) ? int(raw.veins[i]) : 0)),
    bossReady: int(raw?.bossReady),
  }
}
export function assemble(v: Voyage, bag: Inventory, kind: Vehicle) {
  if (v[kind]) return
  const inventory = { ...bag }
  for (const key of materials) {
    inventory[key] -= recipes[kind].cost[key] ?? 0
    if (inventory[key] < 0) return
  }
  return { voyage: { ...v, [kind]: true }, inventory }
}
export const rankOf = (v: Voyage, gear: Gear) => (gear === 'blade' ? v.bladeRank : v.armorRank)
export function strengthen(v: Voyage, a: Adventure, gear: Gear) {
  const cost = rankOf(v, gear) + 1
  if (!a[gear] || cost > 3 || v.relics < cost) return
  return { ...v, [gear === 'blade' ? 'bladeRank' : 'armorRank']: cost, relics: v.relics - cost }
}
export const attackPower = (a: Adventure, v: Voyage) => damage(a) + (a.blade ? 6 * v.bladeRank : 0)
export const damageTaken = (a: Adventure, v: Voyage, power: number) =>
  a.armor ? Math.max(1, Math.round((power * (6 - v.armorRank)) / 12)) : power

export function mine(v: Voyage, elapsed: number, i: number) {
  if (
    !Number.isInteger(i) ||
    i < 0 ||
    i >= v.veins.length ||
    elapsed < v.veins[i] ||
    v.relics >= limit ||
    elapsed >= maxTime
  )
    return
  const veins = [...v.veins]
  veins[i] = Math.min(maxTime, elapsed + 45)
  return { ...v, veins, relics: v.relics + 1 }
}
export function bossLoot(v: Voyage, a: Adventure) {
  if (a.elapsed < v.bossReady || a.elapsed >= maxTime) return
  return {
    voyage: {
      ...v,
      cleared: true,
      relics: Math.min(limit, v.relics + 4),
      bossReady: Math.min(maxTime, a.elapsed + 90),
    },
    adventure: gain(a, 150),
  }
}
