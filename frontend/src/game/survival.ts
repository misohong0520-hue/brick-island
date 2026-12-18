import {
  claim,
  defeat,
  eat,
  equipment,
  forge,
  levelOf,
  restUntil,
  tick,
  unlock,
  type Adventure,
  type Gear,
  type QuestId,
} from './adventure'
import { bounds, type Build, type Cell } from './construction'
import { chime, input, live, notify, panel, release, save, useGame } from './play'
import { spawn } from './world'
import { damageTaken } from './voyage'

export function sheltered(builds: Build[], p: Cell) {
  return (
    Math.hypot(p.x + 8.6, p.z + 0.6) < 2.6 ||
    builds.some((b) => {
      if (b.kind !== 'cabin') return false
      const { x, z, w, d } = bounds(b)
      return Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2
    })
  )
}

export function equip(gear: Gear) {
  const { adventure, inventory } = useGame.getState()
  const result = forge(adventure, inventory, gear)
  if (!result) return
  useGame.setState(result)
  chime(624)
  setTimeout(() => chime(880), 100)
  void save()
  return equipment[gear].name + ' 장착 완료'
}

export function consume() {
  const current = useGame.getState().adventure
  const adventure = eat(current)
  const msg = adventure
    ? '야자열매를 먹었어요'
    : current.food
      ? '체력과 포만감이 가득 찼어요'
      : '야자수를 베어 열매를 모으세요'
  if (adventure) {
    useGame.setState({ adventure })
    chime(740)
    void save()
  }
  if (!useGame.getState().panel) notify(msg)
  return msg
}

export function rest() {
  const s = useGame.getState()
  if (!sheltered(s.builds, live) || s.adventure.hunger < 10) return
  useGame.setState({ adventure: restUntil(s.adventure) })
  panel(null)
  chime(524)
  notify('푹 쉬었어요 · 체력 회복')
  void save()
}
function reward(adventure: Adventure, text: string) {
  const previous = useGame.getState().adventure
  const up = levelOf(adventure.xp) > levelOf(previous.xp)
  const message = (up ? '레벨 ' + levelOf(adventure.xp) + ' 달성! · ' : '') + text
  useGame.setState({ adventure })
  chime(659)
  setTimeout(() => chime(988), 125)
  if (up) setTimeout(() => chime(1319), 245)
  if (!useGame.getState().panel) notify(message)
  void save()
  return message
}
export function receive(id: QuestId) {
  const a = useGame.getState().adventure
  const next = claim(id, useGame.getState())
  if (next) return reward(next, '퀘스트 보상 +' + (next.xp - a.xp) + ' XP')
}
export function fieldAction(held = false) {
  const { adventure, encounter, panel, plan } = useGame.getState()
  if (panel || plan) return
  if (typeof encounter === 'string') {
    // Commit on input so opening a menu in the same frame cannot cancel the reward.
    const a = unlock(adventure, encounter)
    if (a) {
      useGame.setState({ encounter: null })
      reward(a, '수정 +2 · 야자열매 +1 · 30 XP')
    }
    return
  }
  input.combat = true
  input.combatHeld = held
}
export function victory(index: number) {
  const a = defeat(useGame.getState().adventure, index)
  if (a) reward(a, '브릭 게 처치! 수정 +1 · 35 XP')
}

function returnToShore(adventure: Adventure) {
  release()
  const s = useGame.getState()
  const revived = { ...adventure, health: 100, hunger: 65 }
  Object.assign(live, { x: spawn.x, z: spawn.z, y: 0.56, safeX: spawn.x, safeZ: spawn.z })
  input.yaw = 0
  useGame.setState({
    adventure: revived,
    zone: 'home',
    ride: null,
    travel: null,
    bossHP: null,
    checkpoint: {
      ...spawn,
      voyage: s.voyage,
      adventure: revived,
      inventory: s.inventory,
      selected: s.selected,
      depleted: s.depleted,
      visited: s.visited,
      stock: s.stock,
      builds: s.builds,
    },
    reset: s.reset + 1,
    target: null,
    hits: 0,
    impact: null,
    encounter: null,
  })
  notify('해변에서 다시 시작해요 · 소지품 유지')
  chime(220)
  void save()
}

export function takeHit(power = 12) {
  const { adventure: a, hurt, voyage } = useGame.getState()
  const next = { ...a, health: a.health - damageTaken(a, voyage, power) }
  if (next.health <= 0) return returnToShore(next)
  useGame.setState({ adventure: next, hurt: hurt + 1 })
  chime(122)
  void save()
}
export function stepClock() {
  const { adventure, hurt } = useGame.getState()
  const next = tick(adventure)
  if (next.health <= 0) return returnToShore(next)
  useGame.setState({ adventure: next, hurt: hurt + Number(next.health < adventure.health) })
  if (next.hunger === 20 && adventure.hunger !== 20) notify('배가 고파요 · 야자열매를 먹으세요')
}

// Only the attack pose is transient. Kills, cooldowns and earned rewards live in the checkpoint.
export const swing = { progress: 0, angle: 0 }
