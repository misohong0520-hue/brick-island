import test from 'node:test'
import assert from 'node:assert/strict'
import { guidePlan } from '../src/game/guidePlan'
import { spawn } from '../src/game/world'

type State = Parameters<typeof guidePlan>[0]
const home: State = { ...spawn, zone: 'home', ride: null, travel: null, bossHP: null }
const stocked = { wood: 3, leaf: 2, stone: 4, gold: 1 }

test('the guide offers only available recipes, with accurate shortfalls and no inventory mutations', () => {
  const game = { ...home, inventory: { ...stocked, wood: 1 } }
  const snapshot = structuredClone(game)
  const steps = guidePlan(game, 'build')
  assert.match(steps[0].detail, /목재 2개/)
  assert.equal(steps[0].action, 'wood')
  assert(!steps.some((step) => step.id === 'cabin'))
  assert.deepEqual(snapshot, game)
  const ready = { ...home, inventory: stocked }
  assert.equal(guidePlan(ready, 'build')[0].id, 'cabin')
  assert.equal(guidePlan(ready, 'voyage')[0].id, 'boat')
  assert.equal(guidePlan(ready, 'battle')[0].id, 'blade')
  assert.equal(guidePlan({ ...ready, voyage: { ...home.voyage, boat: true } }, 'voyage')[0].id, 'sail')
})

test('the guide prioritizes food and available rewards, removes claimed rewards and opened chests', () => {
  const state: State = {
    ...home,
    visited: ['camp'],
    adventure: { ...home.adventure, health: 5, opened: ['camp'] },
  }
  const steps = guidePlan(state, 'battle')
  assert.deepEqual(
    steps.slice(0, 2).map((s) => s.id),
    ['eat', 'reward'],
  )
  assert(!steps.some((s) => s.id === 'crab'))
  const done = guidePlan(
    { ...state, adventure: { ...state.adventure, claimed: ['discover', 'treasure'] } },
    'next',
  )
  assert(!done.some((s) => s.id === 'reward'))
  assert.match(done.find((s) => s.id === 'chest')!.title, /선착장/)
})

test('recommendations stay usable in vehicles, the crystal island and the cave', () => {
  const cases: [Partial<State>, string][] = [
    [{ ride: 'car', travel: 'park' }, 'park'],
    [{ zone: 'sea', ride: 'boat', travel: 'island' }, 'land'],
    [{ zone: 'island' }, 'mine'],
    [{ zone: 'cave', bossHP: 30 }, 'boss'],
    [{ zone: 'cave', voyage: { ...home.voyage, bossReady: 40 } }, 'exit'],
  ]
  for (const [state, id] of cases) {
    assert.equal(guidePlan({ ...home, ...state }, 'next')[0].id, id)
    for (const goal of ['next', 'voyage', 'build', 'battle'] as const) {
      const steps = guidePlan({ ...home, ...state }, goal)
      assert(steps.length >= 3 && steps.length <= 5)
      assert.equal(new Set(steps.map((s) => s.id)).size, steps.length)
      assert(!steps.some((s) => ['tree', 'rock', 'gold', 'build', 'cabin'].includes(s.id)))
    }
  }
})
