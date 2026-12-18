import { docks, inHarbor, landing, veins, zoneAt } from './archipelago'
import { bounds } from './construction'
import { chime, input, live, notify, panel, release, save, useGame, defaultView } from './play'
import { floorAt, safePoint, isDock, sea } from './terrain'
import { bossLoot, mine, type Vehicle } from './voyage'

export const prompts = {
  boat: '보트 타기',
  craft: '보트 조립',
  island: '수정섬 상륙',
  home: '본섬 상륙',
  gate: '동굴 입장',
  exit: '동굴 나가기',
  ore: '희귀 브릭 채굴',
  park: '버기 내리기',
}
export type TravelAction = keyof typeof prompts

function nearbyVein() {
  const { voyage, adventure } = useGame.getState()
  return veins.findIndex(
    ({ x, z }, i) => Math.hypot(live.x - x, live.z - z) < 2.35 && adventure.elapsed >= voyage.veins[i],
  )
}
function available(): TravelAction | null {
  const { ride, voyage, zone } = useGame.getState()
  const { x, y, z } = live
  if (ride === 'boat') return landing(x, z)
  if (ride === 'car') return 'park'
  if (Math.abs(y - floorAt(x, z)) > 0.28) return null
  if (zone === 'cave') return Math.hypot(x - 65, z + 43) < 2.45 ? 'exit' : null
  if (inHarbor(x, z)) return voyage.boat ? 'boat' : 'craft'
  if (zone === 'island') {
    if (Math.hypot(x + 1, z + 51.3) < 2.5) return 'gate'
    if (nearbyVein() !== -1) return 'ore'
  }
  return null
}
export function updateTravel() {
  const travel = available()
  if (travel !== useGame.getState().travel) useGame.setState({ travel })
}

// A transition always re-creates the character controller. Only dry ground is checkpointed.
function transfer(x: number, z: number, yaw: number, ride: Vehicle | null = null) {
  const s = useGame.getState()
  if (!s.checkpoint) return
  release()
  const zone = ride === 'boat' ? 'sea' : zoneAt(x, z)
  const dry = ride === 'boat' ? (s.zone === 'island' ? docks.island : docks.home) : { x, z }
  const voyage = zone === 'island' ? { ...s.voyage, discovered: true } : s.voyage
  Object.assign(live, { x, z, y: ride === 'boat' ? sea : floorAt(x, z) + 0.027, safeX: dry.x, safeZ: dry.z })
  Object.assign(input, defaultView, { yaw, heading: Math.PI - yaw })
  useGame.setState({
    checkpoint: { ...s.checkpoint, x, z, yaw, voyage },
    reset: s.reset + 1,
    zone,
    ride,
    voyage,
    panel: null,
    target: null,
    hits: 0,
    impact: null,
    encounter: null,
    bossHP: null,
    travel: null,
    toast: '',
  })
  chime(523)
  updateTravel()
  void save()
}

export function canDrive(x: number, z: number, height: number) {
  const { builds, depleted } = useGame.getState()
  if (isDock(x, z) || Math.abs(floorAt(x, z) - height) > 0.31) return false
  // Test the chassis footprint so rotating a stopped vehicle cannot trap its driver.
  for (const [dx, dz] of carSamples) {
    const u = x + dx,
      v = z + dz
    if (!safePoint(u, v, depleted) || Math.abs(floorAt(u, v) - floorAt(x, z)) > 0.57) return false
  }
  return !builds.some((b) => {
    const p = bounds(b)
    return Math.abs(x - p.x) < p.w / 2 + 1 && Math.abs(z - p.z) < p.d / 2 + 1
  })
}
const carSamples = [
  [0, 0],
  ...Array.from({ length: 8 }, (_, i) => [
    Math.sin((i * Math.PI) / 4) * 0.68,
    Math.cos((i * Math.PI) / 4) * 0.68,
  ]),
]
export function mountCar() {
  const s = useGame.getState()
  if (!s.voyage.car || s.zone !== 'home' || s.ride || s.plan) return
  if (!canDrive(live.x, live.z, live.y)) return '넓고 평평한 본섬 땅으로 이동하세요'
  transfer(live.x, live.z, input.yaw, 'car')
}
export function travelNow() {
  const s = useGame.getState()
  if (s.plan || (s.panel && s.panel !== 'garage')) return
  const action = available()
  switch (action) {
    case 'park':
      return transfer(live.x, live.z, input.yaw)
    case 'boat': {
      const pier = s.zone === 'island' ? docks.island : docks.home
      return transfer(pier.x, pier.launch, pier.yaw, 'boat')
    }
    case 'craft':
      return panel('garage')
    case 'home':
    case 'island': {
      const pier = docks[action]
      transfer(pier.x, pier.z, action === 'home' ? Math.PI : 0)
      return notify(action === 'home' ? '본섬에 돌아왔어요' : '수정섬 도착! 북쪽 신전을 찾아보세요')
    }
    case 'gate':
      return transfer(65, -44, 0)
    case 'exit':
      return transfer(-1, -50.6, Math.PI)
    case 'ore': {
      const voyage = mine(s.voyage, s.adventure.elapsed, nearbyVein())
      if (!voyage) return notify('희귀 브릭 가방이 가득 찼어요')
      useGame.setState({ voyage, travel: null })
      chime(760)
      setTimeout(() => chime(1100), 85)
      notify('희귀 브릭 +1')
      void save()
      return
    }
  }
  if (s.ride === 'boat') return notify('지도에서 양쪽 부두의 위치를 확인하세요')
  if (s.voyage.car && s.zone === 'home') {
    const error = mountCar()
    if (error) notify(error)
  } else if (s.zone === 'cave') notify('남쪽 청록색 발판에서 나갈 수 있어요')
  else if (s.zone === 'island') notify('광맥, 신전 입구나 부두에 다가가세요')
  else panel('garage')
}
export function slayGuardian() {
  const s = useGame.getState()
  if (s.zone !== 'cave') return
  const loot = bossLoot(s.voyage, s.adventure)
  if (!loot) return
  useGame.setState({ ...loot, encounter: null, bossHP: null })
  notify('수호자 처치! 희귀 브릭 +' + (loot.voyage.relics - s.voyage.relics) + ' · 150 XP')
  ;[523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => chime(freq), 110 * i))
  void save()
}
