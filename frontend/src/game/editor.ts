import {
  bounds,
  candidate,
  craft,
  inRange,
  kinds,
  missing,
  placementError,
  recipes,
  removalError,
  topAt,
  type Cell,
  type PieceKind,
} from './construction'
import { chime, input, live, notify, release, save, select, useGame, type Draft, type Plan } from './play'
import { inspectBlueprint, locateBlueprint } from './blueprint'
import { blocked, useProfile } from './progress'
import { items, slots, type Material } from './harvest'
import { clamp, tiles } from './terrain'

// The editor has its own view, so leaving it restores the exploration camera exactly.
export const orbit = { x: 0, z: 0, yaw: 0, pitch: 0.76, zoom: 1 }
export const pointer = { point: null as null | Cell }

function ownsDraft(draft: Draft) {
  const profile = useProfile.getState()
  return profile.player?.id === draft.owner && !blocked(profile.phase)
}

export function openDesign(draft: Draft) {
  const state = useGame.getState()
  if (state.panel !== 'designer' || state.zone !== 'home' || state.ride || !ownsDraft(draft)) return
  const { cursor, turn } = locateBlueprint(draft.design, state, live, input.yaw)
  release()
  pointer.point = null
  Object.assign(orbit, { ...cursor, yaw: (turn * Math.PI) / 2 - 0.48, pitch: 0.62, zoom: 1 })
  useGame.setState({
    plan: { kind: 'blueprint', cursor, turn, draft },
    draft,
    panel: null,
    target: null,
    hits: 0,
    impact: null,
    toast: '',
  })
  chime(587)
}

export function leaveDesign(destination: 'designer' | null) {
  if (useGame.getState().plan?.kind !== 'blueprint') return
  release()
  pointer.point = null
  useGame.setState({ plan: null, panel: destination, toast: '' })
}

// Previews never spend materials. Recheck the live island and commit the full set in one write.
export function confirmDesign() {
  const state = useGame.getState()
  const { plan } = state
  if (plan?.kind !== 'blueprint' || state.panel || state.zone !== 'home' || state.ride) return
  const { draft, cursor, turn } = plan
  if (!ownsDraft(draft)) return notify('로그인 상태를 확인해 주세요')
  const { next, reason } = inspectBlueprint(draft.design, cursor, turn, state, live)
  if (!next) return notify(reason || '부족한 재료를 모아 주세요')
  release()
  pointer.point = null
  useGame.setState({ ...next, plan: null, draft: null })
  notify(draft.design.title + ' 건축 완료!')
  chime(659)
  setTimeout(() => chime(988), 95)
  void save()
}
export function toggleBuild() {
  const state = useGame.getState()
  if (state.zone !== 'home' || state.ride) return notify('본섬에서 탈것을 내린 뒤 건축하세요')
  release()
  pointer.point = null
  if (state.plan) {
    useGame.setState({ plan: null, toast: '' })
    void save()
    return
  }
  const choices: PieceKind[] = ['cabin', 'lamp', 'plank', 'stone', 'window', 'roof']
  const kind =
    choices.find((k) => state.stock[k]) ?? choices.find((k) => !missing(k, state.inventory)) ?? 'cabin'
  const yaw = (Math.round(input.yaw / (Math.PI / 2)) * Math.PI) / 2
  const turn = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4
  const ideal = { x: live.x + Math.sin(yaw) * 3.9, z: live.z - Math.cos(yaw) * 3.9 }
  let cursor = { x: Math.round(ideal.x), z: Math.round(ideal.z) }
  const distance = (c: Cell) => Math.hypot(c.x - ideal.x, c.z - ideal.z)
  const free = tiles
    .filter((t) => Math.hypot(t.x - live.x, t.z - live.z) < 8)
    .sort((a, b) => distance(a) - distance(b))
    .find((t) => {
      const b = candidate(state.builds, kind, turn, t)
      return !b.level && !placementError(state.builds, b, live)
    })
  if (free) cursor = { x: free.x, z: free.z }
  const p = bounds(candidate(state.builds, kind, turn, cursor))
  Object.assign(orbit, { x: p.x, z: p.z, yaw: yaw - 0.48, pitch: 0.74, zoom: 1 })
  useGame.setState({ plan: { kind, turn, cursor }, target: null, hits: 0, impact: null, toast: '' })
  chime(587)
}
export function choose(kind: Plan['kind']) {
  const { plan, builds } = useGame.getState()
  if (!plan || plan.kind === 'blueprint') return
  let cursor = plan.cursor
  if (kind === 'remove' && !topAt(builds, cursor)) {
    const distance = (c: Cell) => Math.hypot(c.x - cursor.x, c.z - cursor.z)
    const nearest = builds.filter((b) => inRange(b, live)).sort((a, b) => distance(a) - distance(b))[0]
    if (nearest) cursor = { x: nearest.x, z: nearest.z }
  }
  useGame.setState({ plan: { ...plan, kind, cursor }, toast: '' })
  chime(415)
}
export function point(cursor: Cell) {
  const { plan } = useGame.getState()
  if (!plan || (plan.cursor.x === cursor.x && plan.cursor.z === cursor.z)) return
  if (plan.kind === 'blueprint') {
    if (Math.hypot(cursor.x - live.x, cursor.z - live.z) > 9) return
    Object.assign(orbit, cursor)
  }
  useGame.setState({ plan: { ...plan, cursor }, toast: '' })
}
export function rotate() {
  const { plan } = useGame.getState()
  if (!plan || plan.kind === 'remove') return
  useGame.setState({ plan: { ...plan, turn: (plan.turn + 1) % 4 }, toast: '' })
  chime(493)
}
export function findMaterial(item: Material) {
  if (useGame.getState().plan) toggleBuild()
  select(slots.indexOf(item))
  notify(items[item].name + ' 위치를 지도에 표시했어요')
}
export function make() {
  const state = useGame.getState()
  const kind = state.plan?.kind
  if (!kind || kind === 'remove' || kind === 'blueprint') return
  const made = craft(state, kind)
  if (!made) return notify('재료와 보관 수량을 확인하세요')
  useGame.setState(made)
  chime(784)
  notify(recipes[kind].name + ' 제작 +1')
  void save()
}
export function preview(plan: Plan, state = useGame.getState()) {
  const { kind, cursor, turn } = plan
  if (kind === 'remove') {
    const build = topAt(state.builds, cursor)
    return { build, reason: removalError(state, build, live) }
  }
  const build = candidate(state.builds, kind, turn, cursor)
  return { build, reason: placementError(state.builds, build, live) }
}
export function apply() {
  const state = useGame.getState()
  const { plan, builds } = state
  if (!plan || state.panel || plan.kind === 'blueprint') return
  const { build, reason } = preview(plan, state)
  if (reason || !build) return notify(reason)
  const { kind } = build
  if (plan.kind === 'remove') {
    useGame.setState({
      builds: builds.filter((b) => b !== build),
      stock: { ...state.stock, [kind]: state.stock[kind] + 1 },
    })
    notify(recipes[kind].name + ' 회수 +1')
    chime(330)
  } else {
    // Craft-on-place and removal each produce a single atomic checkpoint.
    const supply = state.stock[kind] ? state : craft(state, kind)
    if (!supply) return notify('재료를 먼저 모아 주세요')
    useGame.setState({
      builds: [...builds, build],
      inventory: supply.inventory,
      stock: { ...supply.stock, [kind]: supply.stock[kind] - 1 },
    })
    chime(659)
    setTimeout(() => chime(988), 95)
    notify(recipes[kind].name + ' 설치 완료!')
  }
  void save()
}
export function editorKey(code: string) {
  const { plan } = useGame.getState()
  if (!plan) return
  if (plan.kind === 'blueprint' && code === 'Escape') return leaveDesign('designer')
  if (code === 'KeyB' || code === 'Escape') return toggleBuild()
  if (code === 'KeyR') return rotate()
  // Never let single-brick hotkeys spend materials or change an AI preview.
  if (plan.kind === 'blueprint' && !/^(Arrow|Key[WASD])/.test(code)) return
  if (code === 'KeyX') return choose('remove')
  if (code === 'KeyC') return make()
  if (code === 'Space' || code === 'Enter') return apply()
  if (code.startsWith('Digit')) return choose(kinds[Number(code.slice(-1)) - 1])
  let dx = +(code === 'KeyD' || code === 'ArrowRight') - +(code === 'KeyA' || code === 'ArrowLeft')
  let dz = +(code === 'KeyS' || code === 'ArrowDown') - +(code === 'KeyW' || code === 'ArrowUp')
  if (!dx && !dz) return
  const turns = ((Math.round(orbit.yaw / (Math.PI / 2)) % 4) + 4) % 4
  for (let i = 0; i < turns; i++) [dx, dz] = [-dz, dx]
  const cursor = { x: plan.cursor.x + dx, z: plan.cursor.z + dz }
  if (Math.hypot(cursor.x - live.x, cursor.z - live.z) > 9) return
  point(cursor)
  orbit.x = cursor.x + clamp(orbit.x - cursor.x, -1.8, 1.8)
  orbit.z = cursor.z + clamp(orbit.z - cursor.z, -1.8, 1.8)
}
