import { create } from 'zustand'
import { zoneAt, type Zone } from './archipelago'
import { initialVoyage, type Vehicle, type Voyage } from './voyage'
import type { TravelAction } from './travel'
import { initialAdventure, type Adventure } from './adventure'
import { emptyWorkshop, type Cell, type PieceKind, type Workshop } from './construction'
import type { Blueprint } from './blueprint'
import { Howl } from 'howler'
import { clamp, floorAt, sites, spawn, resources, type Checkpoint, type SiteId } from './world'
import { openSave, persist } from './progress'
import {
  collect,
  emptyPack,
  materials,
  regrow,
  slots,
  sources,
  type Pack,
  type Resource,
  type Inventory,
} from './harvest'

export type Panel =
  | 'map'
  | 'pause'
  | 'reset'
  | 'done'
  | 'bag'
  | 'journal'
  | 'forge'
  | 'garage'
  | 'account'
  | 'shop'
  | 'guide'
  | 'designer'
  | null
export type Impact = { node: Resource; received?: Partial<Inventory>; fruit?: boolean }
export type Plan = { kind: PieceKind | 'remove'; turn: number; cursor: Cell }
export type Draft = { owner: string; prompt: string; design: Blueprint }
export type DesignPlan = { kind: 'blueprint'; turn: number; cursor: Cell; draft: Draft }
type State = Pack &
  Workshop & {
    adventure: Adventure
    voyage: Voyage
    ride: Vehicle | null
    zone: Zone
    travel: TravelAction | null
    bossHP: number | null
    encounter: SiteId | number | null
    hurt: number
    plan: Plan | DesignPlan | null
    // Keep the last preview while collecting materials. A draft never enters a checkpoint.
    draft: Draft | null
    target: Resource | null
    hits: number
    impact: Impact | null
    panel: Panel
    checkpoint: Checkpoint | null
    ready: boolean
    sound: boolean
    toast: string
    visited: SiteId[]
    reset: number
  }
export const useGame = create<State>(() => ({
  ...emptyPack,
  ...emptyWorkshop,
  adventure: initialAdventure,
  voyage: initialVoyage,
  zone: 'home',
  ride: null,
  travel: null,
  bossHP: null,
  encounter: null,
  hurt: 0,
  plan: null,
  draft: null,
  target: null,
  hits: 0,
  impact: null,
  panel: null,
  checkpoint: null,
  ready: false,
  sound: true,
  toast: '',
  visited: [],
  reset: 0,
}))
export const defaultView = { pitch: 0.189, distance: 7.2 }
export const input = {
  combat: false,
  combatHeld: false,
  gatherHeld: false,
  strike: false,
  tap: null as null | { x: number; y: number },
  keys: new Set<string>(),
  stickX: 0,
  stickY: 0,
  jump: false,
  yaw: 0,
  ...defaultView,
  heading: Math.PI,
}
export function release() {
  input.combat = input.combatHeld = false
  input.gatherHeld = input.strike = false
  input.tap = null
  input.keys.clear()
  input.jump = false
  input.stickX = input.stickY = 0
}
export function look(dx: number, dy: number) {
  if (useGame.getState().zone === 'cave') return
  input.yaw = (input.yaw + dx * 0.005) % (Math.PI * 2)
  input.pitch = clamp(input.pitch + dy * 0.004, 0.055, 1.12)
}

let toastTimer: ReturnType<typeof setTimeout>
export function notify(toast: string) {
  clearTimeout(toastTimer)
  useGame.setState({ toast })
  toastTimer = setTimeout(() => useGame.setState({ toast: '' }), 2200)
}

export function select(slot: number) {
  if (!slots[slot]) return
  useGame.setState({ selected: slot })
  chime(slot < 2 ? 370 : 554)
  void save()
}

export function startGather() {
  const { target, panel, plan } = useGame.getState()
  if (panel || plan) return
  if (!target) notify('채집할 나무나 블록에 가까이 가세요')
  input.strike = true
  input.gatherHeld = true
}

export function strike(node: Resource) {
  const state = useGame.getState()
  if (state.target !== node || state.depleted[node.id] || state.panel || state.plan) return
  const hits = state.hits + 1
  if (hits < sources[node.kind].hits) {
    chime((node.kind === 'tree' ? 125 : 252) + hits * 34)
    useGame.setState({ hits, impact: { node } })
    return
  }
  const loot = collect(state, node, Date.now())
  if (!loot) {
    input.gatherHeld = false
    input.keys.delete('KeyE')
    notify('이 자원을 더 담을 수 없어요')
    return
  }
  const { inventory, depleted, received } = loot
  const adventure = state.adventure
  useGame.setState({
    inventory,
    depleted,
    target: null,
    hits: 0,
    impact: { node, received, fruit: node.kind === 'tree' && adventure.food < 9999 },
    adventure: node.kind === 'tree' ? { ...adventure, food: Math.min(9999, adventure.food + 1) } : adventure,
  })
  chime(523)
  setTimeout(() => chime(784), 90)
  setTimeout(() => chime(1047), 190)
  if (materials.some((m) => !state.inventory[m]) && materials.every((m) => inventory[m] > 0)) {
    notify('네 가지 자원을 모두 모았어요!')
  }
  void save()
}

export function renew() {
  const state = useGame.getState()
  if (!state.checkpoint || state.panel) return
  const depleted = regrow(resources, state.depleted, live.x, live.z, Date.now())
  if (depleted !== state.depleted) useGame.setState({ depleted })
}

// Tiny original chimes, generated once as PCM for Howler. No network asset requests.
const tones = new Map<number, Howl>()
export function chime(freq: number) {
  if (!useGame.getState().sound) return
  let audio = tones.get(freq)
  if (!audio) {
    const bytes = new Uint8Array(4044),
      view = new DataView(bytes.buffer)
    const word = (i: number, s: string) => {
      for (let j = 0; j < s.length; j++) bytes[i + j] = s.charCodeAt(j)
    }
    word(0, 'RIFF')
    word(8, 'WAVEfmt ')
    word(36, 'data')
    for (const [i, n] of [
      [4, 4036],
      [16, 16],
      [24, 16000],
      [28, 16000],
      [40, 4000],
    ])
      view.setUint32(i, n, true)
    for (const [i, n] of [
      [20, 1],
      [22, 1],
      [32, 1],
      [34, 8],
    ])
      view.setUint16(i, n, true)
    for (let i = 0; i < 4000; i++) {
      const t = i / 16000
      bytes[i + 44] = Math.round(
        128 + Math.sin(t * 6.283 * freq) * Math.exp(-t * 18) * Math.min(1, t * 180) * 78,
      )
    }
    audio = new Howl({
      src: ['data:audio/wav;base64,' + btoa(String.fromCharCode(...bytes))],
      format: ['wav'],
      volume: 0.28,
    })
    tones.set(freq, audio)
  }
  audio.play()
}
export function visit(id: SiteId) {
  const state = useGame.getState()
  if (state.visited.includes(id)) return
  const visited = [...state.visited, id]
  useGame.setState({ visited })
  chime(659)
  setTimeout(() => chime(988), 125)
  if (visited.length === sites.length) {
    panel('done')
    setTimeout(() => chime(1319), 245)
  } else notify(sites.find((s) => s.id === id)!.name + ' 발견!')
  void save()
}

export const live = { x: spawn.x, z: spawn.z, y: 0.56, safeX: spawn.x, safeZ: spawn.z }
export async function restore(signal: AbortSignal, guestOnly = false) {
  const start = await openSave(signal, guestOnly)
  if (!start || signal.aborted) return
  input.yaw = start.yaw
  live.y = floorAt(start.x, start.z) + 0.027
  live.safeX = live.x = start.x
  live.safeZ = live.z = start.z
  let sound = true
  try {
    sound = localStorage.getItem('brick-island:muted') !== '1'
  } catch {}
  useGame.setState({
    checkpoint: start,
    draft: null,
    plan: null,
    visited: start.visited,
    sound,
    inventory: start.inventory,
    depleted: start.depleted,
    selected: start.selected,
    stock: start.stock,
    builds: start.builds,
    adventure: start.adventure,
    voyage: start.voyage,
    zone: zoneAt(start.x, start.z),
    ride: null,
    travel: null,
    bossHP: null,
  })
  // A pending snapshot is retried only after ownership and the server revision are known.
  void save()
}
export async function save(exiting = false) {
  const state = useGame.getState()
  if (!state.checkpoint) return
  return persist(
    {
      x: +live.safeX.toFixed(3),
      z: +live.safeZ.toFixed(3),
      yaw: input.yaw,
      visited: state.visited,
      inventory: state.inventory,
      depleted: state.depleted,
      selected: state.selected,
      stock: state.stock,
      builds: state.builds,
      adventure: state.adventure,
      voyage: state.voyage,
    },
    exiting,
  )
}
export function panel(next: Panel) {
  release()
  useGame.setState({ panel: next })
  if (next) void save()
}
export function reset() {
  release()
  Object.assign(live, { x: spawn.x, z: spawn.z, y: 0.56, safeX: spawn.x, safeZ: spawn.z })
  Object.assign(input, { yaw: 0, ...defaultView, heading: Math.PI })
  useGame.setState((s) => ({
    ...emptyPack,
    ...emptyWorkshop,
    adventure: initialAdventure,
    voyage: initialVoyage,
    zone: 'home',
    ride: null,
    travel: null,
    bossHP: null,
    encounter: null,
    hurt: 0,
    plan: null,
    draft: null,
    target: null,
    hits: 0,
    impact: null,
    visited: [],
    panel: null,
    reset: s.reset + 1,
    toast: '',
    checkpoint: spawn,
  }))
  void save()
}
export function toggleSound() {
  const sound = !useGame.getState().sound
  useGame.setState({ sound })
  try {
    localStorage.setItem('brick-island:muted', sound ? '0' : '1')
  } catch {}
  if (sound) chime(880)
}
