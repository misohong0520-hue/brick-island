import test from 'node:test'
import assert from 'node:assert/strict'
import {
  inspectBlueprint,
  locateBlueprint,
  parseBlueprint,
  projectBlueprint,
  type Blueprint,
} from '../src/game/blueprint'
import { candidate, maxBuilds, type Build } from '../src/game/construction'
import { floorAt, origin, palms, sanitize, spawn } from '../src/game/world'

const player = { ...origin, safeX: origin.x, safeZ: origin.z }
const stocked = { ...spawn, inventory: { wood: 50, stone: 50, leaf: 50, gold: 50 } }
const stone: Build = { kind: 'stone', x: 0, z: 0, level: 0, turn: 0 }
const lamp: Build = { ...stone, kind: 'lamp' }
const cabin: Build = { ...stone, kind: 'cabin' }
const simple: Blueprint = { title: '정원 조명', site: 'nearby', parts: [lamp] }
const cottage: Blueprint = {
  title: '야자수 카페',
  site: 'palm',
  parts: [
    { ...cabin, x: 1 },
    { ...lamp, z: 2 },
    { ...stone, x: 5, z: 2 },
  ],
}
const tower: Blueprint = {
  title: '등대 1호',
  site: 'nearby',
  parts: [
    stone,
    { ...stone, x: 1 },
    { ...lamp, x: 2 },
    { ...stone, kind: 'window', level: 1 },
    { ...stone, kind: 'roof', level: 2 },
  ],
}
const cursor = { x: 0, z: 4 }

test('only a complete grid made of legal stacks is accepted, regardless of incoming order', () => {
  const reversed = { ...tower, parts: [tower.parts[4], tower.parts[3], ...tower.parts.slice(0, 3)] }
  assert.deepEqual(parseBlueprint(reversed), tower)
  assert.equal(reversed.parts[0].kind, 'roof')
  assert.deepEqual(parseBlueprint(cottage), cottage)
  for (const value of [
    null,
    { ...simple, site: 'ship' },
    { ...simple, title: '<조명>' },
    { ...simple, title: '가'.repeat(25) },
    { ...simple, title: '123' },
    { ...simple, inventory: stocked.inventory },
    ...[
      [],
      [null],
      [stone, stone],
      [lamp, { ...lamp, level: 1 }],
      [stone, { ...stone, kind: 'window', level: 1 }],
      [{ ...stone, kind: 'plank', x: 5 }],
      [{ ...stone, kind: 'window', z: 5, turn: 1 }],
      [cabin, { ...cabin, z: 3 }],
      [cabin, { ...lamp, x: 1, z: 3 }],
      [
        { ...cabin, x: 1, turn: 1 },
        { ...lamp, z: 2 },
      ],
      ...[{ level: 1 }, { x: -1 }, { z: 0.5 }, { level: 6 }, { turn: 4 }, { kind: 'boat' }, { cost: 0 }].map(
        (invalid) => [{ ...stone, ...invalid }],
      ),
      Array.from({ length: 33 }, (_, i) => ({ ...stone, x: i % 6, z: Math.floor(i / 6) })),
    ].map((parts) => ({ ...simple, parts })),
  ])
    assert.equal(parseBlueprint(value), undefined)
})

test('all rotations preserve multi-cell anchors, relative positions and the selected center', () => {
  const original = structuredClone(cottage)
  const expected = [
    [
      [-1, 3],
      [-2, 5],
      [3, 5],
    ],
    [
      [-1, 3],
      [-1, 2],
      [-1, 7],
    ],
    [
      [-1, 3],
      [3, 3],
      [-2, 3],
    ],
    [
      [-1, 3],
      [1, 7],
      [1, 2],
    ],
  ]
  for (const [turn, coords] of expected.entries()) {
    const parts = projectBlueprint(cottage, cursor, turn)
    assert.deepEqual(parts[0], candidate([], 'cabin', turn, cursor))
    assert.deepEqual(
      parts.map((p) => [p.x, p.z]),
      coords,
    )
  }
  assert.deepEqual(cottage, original)
})

test('all parts install together, debit stored pieces first, and survive a checkpoint round trip', () => {
  const state = {
    ...spawn,
    stock: { ...spawn.stock, stone: 1, lamp: 1 },
    inventory: { wood: 1, stone: 2, leaf: 1, gold: 0 },
  }
  const original = structuredClone(state)
  for (const turn of [0, 1, 2, 3]) {
    const view = inspectBlueprint(tower, cursor, turn, state, player)
    assert.equal(view.reason, '')
    assert.deepEqual(view.used, state.stock)
    assert.deepEqual(view.cost, state.inventory)
    assert.deepEqual(view.shortfall, spawn.inventory)
    assert.deepEqual(view.next, { builds: view.parts, stock: spawn.stock, inventory: spawn.inventory })
    const checkpoint = { ...state, ...view.next }
    assert.deepEqual(sanitize(checkpoint), checkpoint)
  }
  assert.deepEqual(state, original)
})

test('shortfall reports all missing materials, without modifying stock or placing any part', () => {
  const state = { ...spawn, stock: { ...spawn.stock, stone: 1 } }
  const original = structuredClone(state)
  const view = inspectBlueprint(tower, cursor, 0, state, player)
  assert.equal(view.reason, '')
  assert.deepEqual(view.shortfall, { wood: 1, stone: 2, leaf: 1, gold: 1 })
  assert.equal(view.next, undefined)
  assert.deepEqual(state, original)
})

test('the entire placement fails on a later obstacle, uneven ground, reach, safe point or capacity', () => {
  const lastCell = { ...stone, x: 1, z: 4 }
  const original = structuredClone(stocked)
  for (const view of [
    inspectBlueprint(tower, cursor, 0, { ...stocked, builds: [lastCell] }, player),
    inspectBlueprint(tower, { x: 0, z: 12 }, 0, stocked, player),
    inspectBlueprint(tower, { x: 0, z: -2 }, 0, stocked, player),
    inspectBlueprint(tower, cursor, 0, stocked, { ...player, safeX: 1, safeZ: 4 }),
    inspectBlueprint(tower, cursor, 0, { ...stocked, builds: Array(maxBuilds - 4).fill(stone) }, player),
    inspectBlueprint(tower, { x: 0, z: 8 }, 0, stocked, player),
    inspectBlueprint(simple, { x: -2, z: 6 }, 0, stocked, player),
  ]) {
    assert.ok(view.reason)
    assert.equal(view.next, undefined)
  }
  assert.deepEqual(stocked, original)
})

test('a new design keeps existing and new cabin doors open', () => {
  const house = candidate([], 'cabin', 0, cursor)
  const doorway = { ...stone, x: 0, z: 6 }
  const first = inspectBlueprint(simple, doorway, 0, { ...stocked, builds: [house] }, player)
  const second = inspectBlueprint(
    { ...simple, parts: [cabin] },
    cursor,
    0,
    { ...stocked, builds: [doorway] },
    player,
  )
  for (const view of [first, second]) {
    assert.match(view.reason, /오두막/)
    assert.equal(view.next, undefined)
  }
})

test('a closed ring cannot surround the player on an otherwise empty tile', () => {
  const ring = {
    ...simple,
    parts: [0, 1, 2, 3, 5, 6, 7, 8].map((i) => ({
      ...stone,
      x: i % 3,
      z: Math.floor(i / 3),
    })),
  }
  const { next, reason } = inspectBlueprint(ring, cursor, 0, stocked, { ...player, ...cursor })
  assert.equal(next, undefined)
  assert.match(reason, /건물 밖/)
})

test('search prefers the requested surroundings and finds legal sites even without supplies', () => {
  const nearby = locateBlueprint(simple, spawn, player, 0)
  assert.deepEqual(nearby, { cursor, turn: 0 })
  const coast = locateBlueprint({ ...simple, site: 'coast' }, spawn, player, 0)
  assert.equal(floorAt(coast.cursor.x, coast.cursor.z), 0)
  const palm = locateBlueprint({ ...simple, site: 'palm' }, spawn, player, 0)
  assert.ok(palms.some(([x, z]) => Math.hypot(x - palm.cursor.x, z - palm.cursor.z) < 2))
  for (const design of [simple, cottage, tower]) {
    const found = locateBlueprint(design, spawn, player, -Math.PI / 2)
    assert.equal(inspectBlueprint(design, found.cursor, found.turn, spawn, player).reason, '')
    assert.ok(inspectBlueprint(design, found.cursor, found.turn, stocked, player).next)
  }
})
