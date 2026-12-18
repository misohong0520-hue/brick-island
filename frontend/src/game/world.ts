import { emptyPack, restorePack } from './harvest'
import { initialAdventure, restoreAdventure } from './adventure'
import { initialVoyage, restoreVoyage } from './voyage'
import { zoneAt } from './archipelago'
import { origin, resources, safePoint, sites, type SiteId } from './terrain'
import { emptyWorkshop, insideWall, restoreWorkshop } from './construction'

export * from './terrain'
export const spawn = {
  ...origin,
  yaw: 0,
  visited: [] as SiteId[],
  ...emptyPack,
  ...emptyWorkshop,
  adventure: initialAdventure,
  voyage: initialVoyage,
}
export type Checkpoint = typeof spawn

export function sanitize(value: unknown): Checkpoint | undefined {
  if (!value || typeof value !== 'object') return
  const { x, z, yaw, visited } = value as Checkpoint
  if (![x, z, yaw].every(Number.isFinite) || !Array.isArray(visited)) return
  const pack = restorePack(value as Partial<Checkpoint>, resources, Date.now(), x, z)
  const workshop = restoreWorkshop(value as Partial<Checkpoint>)
  const voyage = restoreVoyage((value as Partial<Checkpoint>).voyage)
  const zone = zoneAt(x, z)
  const pos =
    (zone === 'home' || (voyage.discovered && voyage.boat)) &&
    safePoint(x, z, pack.depleted) &&
    !insideWall(workshop.builds, x, z)
      ? { x, z, yaw: zone === 'cave' ? 0 : yaw % (Math.PI * 2) }
      : { ...origin, yaw: 0 }
  return {
    ...pos,
    visited: sites.filter((s) => visited.includes(s.id)).map((s) => s.id),
    ...pack,
    ...workshop,
    adventure: restoreAdventure((value as Partial<Checkpoint>).adventure),
    voyage,
  }
}
