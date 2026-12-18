import test from 'node:test'
import assert from 'node:assert/strict'
import { floorAt, groundBoxes, resources, safePoint, sanitize, sites, spawn, tiles } from '../src/game/world'
import { collect, limit, matched, nearest, regrow } from '../src/game/harvest'

test('physics floor matches the visible island without overlapping tiles', () => {
  const boxes = groundBoxes()
  assert.ok(boxes.length < tiles.length / 2)
  for (const { x, z, height } of tiles) {
    const hit = boxes.filter((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)
    assert.equal(hit.length, 1)
    assert.ok(Math.abs(hit[0].h - 1 - height) < 1e-6)
  }
  assert.equal(floorAt(-1, -18), 0)
  assert.ok(floorAt(-1, -20) < 0)
})
function reachableFrom(point: { x: number; z: number }) {
  const start = [Math.round(point.x), Math.round(point.z)]
  const queue = [start],
    seen = new Set([start.join()])
  for (const [x, z] of queue) {
    for (const [i, j] of [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ]) {
      const key = [i, j].join()
      if (!seen.has(key) && safePoint(i, j) && Math.abs(floorAt(i, j) - floorAt(x, z)) <= 0.36) {
        seen.add(key)
        queue.push([i, j])
      }
    }
  }
  return queue
}
test('each landmark has a clear, walkable approach from spawn and back', () => {
  const queue = reachableFrom(spawn)
  for (const { tx, tz, name } of sites) {
    assert.ok(safePoint(tx, tz), name)
    assert.ok(
      queue.some(([x, z]) => Math.hypot(tx - x, tz - z) < 1),
      name,
    )
  }
  for (const n of resources) {
    assert.ok(floorAt(n.x, n.z) >= 0, n.id + ' must be on land')
    assert.ok(
      queue.some(
        ([x, z]) => Math.hypot(n.x - x, n.z - z) < 2.45 && Math.abs(floorAt(x, z) - floorAt(n.x, n.z)) < 1.5,
      ),
      n.id,
    )
  }
})
test('depleted objects have no collision and cannot be rewarded twice', () => {
  const node = nearest(resources, {}, spawn.x, spawn.z)!
  assert.equal(node.id, 'cache-0')
  const changes = collect(spawn, node, 1000)!
  const pack = { ...spawn, ...changes }
  assert.equal(pack.inventory.gold, 1)
  assert.equal(spawn.inventory.gold, 0)
  assert.equal(collect(pack, node, 1000), undefined)
  assert.equal(nearest(resources, pack.depleted, spawn.x, spawn.z), null)
  assert.equal(safePoint(node.x, node.z), false)
  assert.equal(safePoint(node.x, node.z, pack.depleted), true)
  assert.equal(regrow(resources, pack.depleted, 0, 0, 90999), pack.depleted)
  assert.equal(regrow(resources, pack.depleted, node.x, node.z, 91000), pack.depleted)
  assert.deepEqual(regrow(resources, pack.depleted, 0, 0, 91000), {})
  const restore = sanitize({ ...pack, x: node.x, z: node.z })!
  assert.equal(restore.x, node.x)
  assert.ok(restore.depleted[node.id])
})
test('legacy, expired and invalid inventory data are safe to load', () => {
  const v1 = { x: 0, z: 7, yaw: 1, visited: ['camp'] }
  assert.deepEqual(sanitize(v1), { ...spawn, ...v1 })
  assert.deepEqual(
    sanitize({
      ...v1,
      inventory: { wood: 5, stone: 1.5, leaf: -3, gold: limit + 1 },
      selected: 23,
      depleted: { 'tree-0': 1, 'cache-44': Date.now() + 10000 },
    }),
    { ...spawn, ...v1, inventory: { wood: 5, stone: 0, leaf: 0, gold: 0 } },
  )
})
test('loot respects stack limits and the two tree drops share a location', () => {
  const tree = resources.find((r) => r.kind === 'tree')!
  const pack = { ...spawn, inventory: { ...spawn.inventory, wood: limit - 1, leaf: limit } }
  const loot = collect(pack, tree, 100)!
  assert.deepEqual(loot.received, { wood: 1 })
  assert.equal(loot.inventory.wood, limit)
  assert.equal(collect({ ...pack, inventory: loot.inventory }, tree, 200), undefined)
  assert.ok(matched('tree', 2) && matched('tree', 4))
  assert.ok(matched('rock', 3) && !matched('rock', 4))
})
test('unsafe checkpoint keeps valid discoveries but moves player back onto land', () => {
  assert.equal(sanitize({ x: Infinity, z: 0, yaw: 0, visited: [] }), undefined)
  for (const [x, z] of [
    [8, -8],
    [30, 30],
    [-9, -3],
  ]) {
    assert.deepEqual(sanitize({ x, z, yaw: 1, visited: ['camp', 'camp', 'oops'] }), {
      ...spawn,
      visited: ['camp'],
    })
  }
})

import {
  bounds,
  candidate,
  craft,
  insideWall,
  placementError,
  removalError,
  topAt,
  type Build,
} from '../src/game/construction'

test('each recipe consumes exactly its materials, without mutating the inventory on failure', () => {
  const costs = {
    stone: { stone: 1 },
    plank: { wood: 1 },
    window: { wood: 1, stone: 1 },
    roof: { leaf: 1 },
    lamp: { gold: 1 },
    cabin: { wood: 3, stone: 4, leaf: 2 },
  }
  for (const kind of Object.keys(costs) as (keyof typeof costs)[]) {
    const inventory = { ...spawn.inventory, ...costs[kind] }
    const state = { ...spawn, inventory }
    assert.deepEqual(craft(state, kind), {
      stock: { ...spawn.stock, [kind]: 1 },
      inventory: spawn.inventory,
    })
    for (const [material, n] of Object.entries(costs[kind])) {
      assert.equal(craft({ ...state, inventory: { ...inventory, [material]: n - 1 } }, kind), undefined)
    }
    assert.equal(craft({ ...state, stock: { ...spawn.stock, [kind]: limit } }, kind), undefined)
    assert.deepEqual(state.inventory, { ...spawn.inventory, ...costs[kind] })
  }
})

const base: Build = { kind: 'stone', x: 0, z: 5, level: 0, turn: 0 }

test('quarter turns change which cells need support and both ends of a window select it', () => {
  const floor = [base, { ...base, x: 1 }]
  const window = candidate(floor, 'window', 0, base)
  assert.equal(window.level, 1)
  assert.equal(placementError(floor, window), '')
  assert.ok(placementError(floor, candidate(floor, 'window', 1, base)))
  const builds = [...floor, window]
  for (const cell of floor) {
    assert.equal(topAt(builds, cell), window)
    assert.ok(removalError({ ...spawn, builds }, cell, spawn))
  }
  assert.equal(removalError({ ...spawn, builds }, window, spawn), '')
  assert.ok(removalError({ ...spawn, builds, stock: { ...spawn.stock, window: limit } }, window, spawn))
  const roof = candidate(builds, 'roof', 2, base)
  assert.equal(placementError(builds, roof), '')
  assert.ok(placementError([...builds, roof], { ...base, level: 3 }))
})

test('the last supported floor is level five and a cabin must start on flat ground', () => {
  const stack: Build[] = []
  for (let level = 0; level < 6; level++) {
    const next = candidate(stack, 'stone', 0, base)
    assert.equal(next.level, level)
    assert.equal(placementError(stack, next), '')
    stack.push(next)
  }
  assert.ok(placementError(stack, candidate(stack, 'stone', 0, base)))
  assert.ok(placementError([], candidate([], 'cabin', 0, { x: 0, z: -3 })))
  const floor = Array.from({ length: 12 }, (_, i) => ({ ...base, x: i % 4, z: 1 + Math.floor(i / 4) }))
  assert.ok(placementError(floor, candidate(floor, 'cabin', 0, { x: 1, z: 2 })))
})

test('placements reserve regrowth sites, landmarks, spawn, player and their last safe cell', () => {
  for (const { x, z } of resources) {
    assert.ok(placementError([], { ...base, x: Math.round(x), z: Math.round(z) }))
  }
  for (const { tx, tz } of sites) {
    assert.ok(placementError([], { ...base, x: Math.round(tx), z: Math.round(tz) }))
  }
  assert.ok(placementError([], { ...base, z: 8 }))
  const player = { x: 0, z: 5, safeX: 1, safeZ: 5 }
  assert.ok(placementError([], base, player))
  assert.ok(placementError([], { ...base, x: 1 }, player))
  assert.equal(placementError([], { ...base, x: 2 }, player), '')
  const far = { ...base, z: -4 }
  assert.equal(placementError([], far), '')
  assert.ok(placementError([], far, player))
  assert.ok(removalError({ ...spawn, builds: [far] }, far, player))
})

test('rotating the cabin keeps the entrance walkable and restores a player inside but never in a wall', () => {
  const front = [
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 0],
  ]
  for (const [turn, [dx, dz]] of front.entries()) {
    const cabin = candidate([], 'cabin', turn, { x: 1, z: 2 })
    assert.equal(placementError([], cabin), '')
    const { x, z } = bounds(cabin)
    const builds = [cabin]
    for (const distance of [0, 0.5, 1, 1.4, 1.8]) {
      assert.equal(insideWall(builds, x + dx * distance, z + dz * distance), false)
    }
    const interior = { ...spawn, builds, x, z }
    assert.deepEqual(sanitize(interior), interior)
    const wall = { ...interior, x: x - dx * 1.4, z: z - dz * 1.4 }
    assert.equal(insideWall(builds, wall.x, wall.z), true)
    assert.deepEqual(sanitize(wall), { ...spawn, builds })
  }
})

test('stage 2 saves gain empty stock and corrupted placements cannot overwrite valid builds', () => {
  const legacy = {
    x: 0,
    z: 7,
    yaw: 0.3,
    visited: ['dock'],
    inventory: { wood: 6, leaf: 1, gold: 0, stone: 5 },
    depleted: {},
    selected: 3,
  }
  assert.deepEqual(sanitize(legacy), { ...spawn, ...legacy })
  const lamp = { ...base, kind: 'lamp', level: 1 }
  const dirty = {
    ...legacy,
    stock: { cabin: -1, roof: 0.5, stone: limit + 1, plank: 2 },
    builds: [
      null,
      { ...base, kind: 'boat' },
      { ...base, x: 1.25 },
      { ...base, turn: 4 },
      { ...base, x: 30 },
      { ...base, z: 8 },
      { ...base, level: 2 },
      base,
      base,
      lamp,
    ],
  }
  assert.deepEqual(sanitize(dirty), {
    ...spawn,
    ...legacy,
    stock: { ...spawn.stock, plank: 2 },
    builds: [base, lamp],
  })
})

import {
  claim,
  damage,
  defeat,
  eat,
  forge,
  initialAdventure,
  levelOf,
  restoreAdventure,
  restUntil,
  tick,
  timeOfDay,
  unlock,
} from '../src/game/adventure'

const maxCounter = 2147483647

test('night spans midnight and resting advances to evening or the next morning', () => {
  assert.equal(timeOfDay(89).night, false)
  assert.equal(timeOfDay(90).night, true)
  assert.deepEqual(timeOfDay(140), { day: 2, hour: 0, night: true, label: '00:00' })
  assert.equal(timeOfDay(199).night, true)
  assert.equal(timeOfDay(200).night, false)
  const evening = restUntil({ ...initialAdventure, health: 60, hunger: 15 })
  assert.deepEqual(evening, { ...initialAdventure, elapsed: 100, health: 95, hunger: 5 })
  const morning = restUntil(evening)
  assert.deepEqual(morning, { ...initialAdventure, elapsed: 220, hunger: 0 })
  assert.equal(restUntil({ ...morning, elapsed: 150 }).elapsed, 220)
  assert.equal(restUntil({ ...morning, elapsed: maxCounter - 1 }).elapsed, maxCounter)
})

test('hunger drains every fourth second and eating restores health without wasting food', () => {
  const hungry = { ...initialAdventure, hunger: 1, health: 50 }
  const before = tick(tick(tick(hungry)))
  assert.deepEqual(before, { ...hungry, elapsed: 3 })
  const starving = tick(before)
  assert.deepEqual(starving, { ...hungry, elapsed: 4, hunger: 0, health: 46 })
  assert.deepEqual(eat(starving), { ...starving, hunger: 40, health: 71, food: 1 })
  assert.deepEqual(eat({ ...initialAdventure, health: 99, hunger: 88 }), { ...initialAdventure, food: 1 })
  assert.equal(eat(initialAdventure), undefined)
  assert.equal(eat({ ...starving, food: 0 }), undefined)
})

test('restoring adventure data keeps valid stats and filters corrupt timers and repeated rewards', () => {
  assert.deepEqual(restoreAdventure(), initialAdventure)
  const raw = JSON.parse(`{
    "elapsed": -1, "health": 0, "hunger": 0, "xp": 1.5, "kills": 2147483648,
    "food": 10000, "gems": 9999, "blade": true, "armor": "yes",
    "opened": ["camp", "camp", "cave"], "claimed": ["hunt", "hunt", "bad"], "respawns": [44, -1, 2.5, 55]
  }`)
  assert.deepEqual(restoreAdventure(raw), {
    ...initialAdventure,
    hunger: 0,
    gems: limit,
    blade: true,
    opened: ['camp'],
    claimed: ['hunt'],
    respawns: [44, 0, 0],
  })
})

test('each chest grants its reward once even after restore, with capped supplies and XP', () => {
  const first = unlock(initialAdventure, 'camp')!
  assert.deepEqual(first, { ...initialAdventure, opened: ['camp'], food: 3, gems: 2, xp: 30 })
  assert.equal(unlock(restoreAdventure(first), 'camp'), undefined)
  const full = { ...first, food: limit, gems: limit - 1, xp: maxCounter - 1 }
  assert.deepEqual(unlock(full, 'dock'), { ...full, opened: ['camp', 'dock'], gems: limit, xp: maxCounter })
})

test('a defeated crab cannot award a second kill before its own 45-second timer expires', () => {
  for (const index of [-1, 0.5, 3]) assert.equal(defeat(initialAdventure, index), undefined)
  const first = defeat({ ...initialAdventure, elapsed: 10 }, 1)!
  assert.deepEqual(first, {
    ...initialAdventure,
    elapsed: 10,
    xp: 35,
    kills: 1,
    gems: 1,
    respawns: [0, 55, 0],
  })
  assert.equal(defeat({ ...first, elapsed: 54 }, 1), undefined)
  assert.equal(defeat(first, 2)?.kills, 2)
  assert.equal(defeat({ ...first, elapsed: 55 }, 1)?.kills, 2)
  const full = { ...first, elapsed: maxCounter - 1, kills: maxCounter, gems: limit, xp: maxCounter }
  assert.deepEqual(defeat(full, 1), { ...full, respawns: [0, maxCounter, 0] })
  assert.equal(defeat({ ...full, elapsed: maxCounter }, 1), undefined)
})

test('forging consumes the exact cost once and leaves the bag intact if gems are missing', () => {
  const inventory = { wood: 2, stone: 2, leaf: 1, gold: 1 }
  const start = { ...initialAdventure, gems: 3 }
  assert.equal(forge(start, { ...inventory, stone: 1 }, 'blade'), undefined)
  assert.equal(forge({ ...start, gems: 2 }, inventory, 'armor'), undefined)
  assert.equal(inventory.gold, 1)
  const sword = forge(start, inventory, 'blade')!
  assert.deepEqual(sword.inventory, { wood: 0, stone: 0, leaf: 1, gold: 1 })
  assert.equal(damage(start), 16)
  assert.equal(damage(sword.adventure), 34)
  assert.equal(forge(sword.adventure, inventory, 'blade'), undefined)
  const armor = forge(sword.adventure, sword.inventory, 'armor')!
  assert.deepEqual(armor.inventory, { wood: 0, stone: 0, leaf: 1, gold: 0 })
  assert.deepEqual(armor.adventure, { ...start, blade: true, armor: true, gems: 0 })
  assert.equal(forge({ ...armor.adventure, gems: 3 }, inventory, 'armor'), undefined)
})

test('all five quests require their objectives and pay once, with one level per 100 XP up to 20', () => {
  const incomplete = { ...spawn, builds: [base], adventure: { ...initialAdventure, kills: 1 } }
  const complete: Parameters<typeof claim>[1] = {
    visited: sites.map((site) => site.id),
    builds: [candidate([], 'cabin', 0, { x: 1, z: 2 })],
    adventure: { ...initialAdventure, opened: [sites[0].id], blade: true, kills: 2 },
  }
  const rewards = { discover: 30, treasure: 40, forge: 50, hunt: 80, home: 100 }
  for (const id of Object.keys(rewards) as (keyof typeof rewards)[]) {
    assert.equal(claim(id, incomplete), undefined)
    const before = complete.adventure.xp
    complete.adventure = claim(id, complete)!
    assert.equal(complete.adventure.xp, before + rewards[id])
    assert.equal(claim(id, complete), undefined)
  }
  assert.equal(levelOf(99), 1)
  assert.equal(levelOf(100), 2)
  assert.equal(levelOf(complete.adventure.xp), 4)
  assert.equal(levelOf(maxCounter), 20)
})

import { chestBounds, isDock } from '../src/game/terrain'
test('treasure chests stay inside cells that were already reserved in stage 3', () => {
  for (const { x, z } of tiles) {
    if (sites.some((s) => Math.hypot(x - s.tx, z - s.tz) < 1.35) || isDock(x, z)) continue
    for (const c of chestBounds) {
      assert.ok(Math.abs(x - c.x) >= (1 + c.w) / 2 + 0.04 || Math.abs(z - c.z) >= (1 + c.d) / 2 + 0.04)
    }
  }
})

import { docks, inHarbor, islandTiles, landing, veins, zoneAt } from '../src/game/archipelago'
import {
  assemble,
  attackPower,
  bossLoot,
  damageTaken,
  initialVoyage,
  mine,
  restoreVoyage,
  strengthen,
} from '../src/game/voyage'

test('vehicle assembly consumes the exact materials once and preserves the other vehicle', () => {
  const bag = { wood: 5, stone: 3, leaf: 2, gold: 1 }
  const boat = assemble(initialVoyage, bag, 'boat')!
  assert.deepEqual(boat.inventory, { wood: 2, stone: 3, leaf: 0, gold: 1 })
  assert.deepEqual(boat.voyage, { ...initialVoyage, boat: true })
  assert.equal(assemble(boat.voyage, bag, 'boat'), undefined)
  assert.equal(assemble(initialVoyage, { ...bag, leaf: 1 }, 'boat'), undefined)
  assert.equal(assemble(boat.voyage, { ...boat.inventory, gold: 0 }, 'car'), undefined)
  const both = assemble(boat.voyage, boat.inventory, 'car')!
  assert.deepEqual(both, { inventory: spawn.inventory, voyage: { ...boat.voyage, car: true } })
  assert.equal(assemble(both.voyage, bag, 'car'), undefined)
  assert.deepEqual(bag, { wood: 5, stone: 3, leaf: 2, gold: 1 })
  assert.deepEqual(boat.inventory, { wood: 2, stone: 3, leaf: 0, gold: 1 })
})

test('upgrades require forged gear, consume one to three relics and cap each rank independently', () => {
  const gear = { ...initialAdventure, blade: true, armor: true, xp: 100 }
  let v = { ...initialVoyage, relics: 12 }
  for (const kind of ['blade', 'armor'] as const) {
    assert.equal(strengthen(v, initialAdventure, kind), undefined)
    for (let rank = 1; rank <= 3; rank++) {
      assert.equal(strengthen({ ...v, relics: rank - 1 }, gear, kind), undefined)
      const next = strengthen(v, gear, kind)!
      assert.deepEqual(next, { ...v, [kind + 'Rank']: rank, relics: v.relics - rank })
      v = next
    }
    assert.equal(strengthen({ ...v, relics: 20 }, gear, kind), undefined)
  }
  assert.equal(v.relics, 0)
  assert.equal(attackPower(initialAdventure, v), 16)
  assert.equal(attackPower(gear, initialVoyage), 36)
  assert.equal(attackPower(gear, v), 54)
  assert.equal(damageTaken(initialAdventure, v, 24), 24)
  assert.equal(damageTaken(gear, initialVoyage, 24), 12)
  assert.equal(damageTaken(gear, v, 24), 6)
  assert.equal(damageTaken(gear, v, 1), 1)
})

test('each vein has an independent 45-second cooldown that survives a reload', () => {
  for (const i of [-1, 0.5, veins.length]) assert.equal(mine(initialVoyage, 10, i), undefined)
  const first = mine(initialVoyage, 10, 1)!
  assert.deepEqual(first, { ...initialVoyage, relics: 1, veins: [0, 55, 0] })
  const second = restoreVoyage(mine(first, 12, 2)!)
  assert.deepEqual(second.veins, [0, 55, 57])
  assert.equal(mine(second, 54, 1), undefined)
  assert.equal(mine(second, 55, 1)?.relics, 3)
  assert.equal(mine({ ...first, relics: limit }, 55, 1), undefined)
  assert.equal(mine(first, maxCounter - 1, 0)?.veins[0], maxCounter)
  assert.equal(mine(first, maxCounter, 0), undefined)
})

test('guardian loot grants four relics and 150 XP once per 90 seconds with capped counters', () => {
  const adventure = { ...initialAdventure, elapsed: 15, xp: 24 }
  const v = { ...initialVoyage, boat: true, discovered: true, relics: 1 }
  const first = bossLoot(v, adventure)!
  assert.deepEqual(first, {
    voyage: { ...v, cleared: true, relics: 5, bossReady: 105 },
    adventure: { ...adventure, xp: 174 },
  })
  const saved = restoreVoyage(first.voyage)
  assert.equal(bossLoot(saved, { ...first.adventure, elapsed: 104 }), undefined)
  assert.equal(bossLoot(saved, { ...first.adventure, elapsed: 105 })?.voyage.relics, 9)
  const late = { ...adventure, elapsed: maxCounter - 1, xp: maxCounter - 5 }
  const last = bossLoot({ ...saved, relics: limit - 1 }, late)!
  assert.equal(last.voyage.relics, limit)
  assert.equal(last.adventure.xp, maxCounter)
  assert.equal(last.voyage.bossReady, maxCounter)
  assert.equal(bossLoot(last.voyage, { ...late, elapsed: maxCounter }), undefined)
})

test('stage 4 checkpoints keep adventure progress and workshop data when voyage fields are absent or corrupt', () => {
  const legacy = {
    x: 0,
    z: 7,
    yaw: 1,
    visited: ['dock'],
    inventory: { wood: 3, leaf: 2, stone: 3, gold: 0 },
    depleted: {},
    selected: 2,
    stock: { ...spawn.stock, window: 2 },
    builds: [base],
    adventure: { ...initialAdventure, blade: true, opened: ['dock'], claimed: ['forge'], xp: 120 },
  }
  assert.deepEqual(sanitize(legacy), { ...legacy, voyage: initialVoyage })
  const bad = {
    boat: 'true',
    car: true,
    discovered: 1,
    cleared: null,
    relics: limit + 1,
    bladeRank: 4,
    armorRank: 2.5,
    veins: [80, -1, 4.5, 5],
    bossReady: maxCounter + 1,
  }
  assert.deepEqual(sanitize({ ...legacy, voyage: bad }), {
    ...legacy,
    voyage: { ...initialVoyage, car: true, veins: [80, 0, 0] },
  })
})

test('both harbors have safe docks and a clear sailing route with no mid-sea landing', () => {
  for (const name of ['home', 'island'] as const) {
    const { x, z, launch } = docks[name]
    assert.equal(zoneAt(x, z), name)
    assert.ok(inHarbor(x, z) && safePoint(x, z))
    assert.equal(landing(x, launch), name)
    assert.equal(landing(x + 4, launch), null)
  }
  for (let z = docks.home.launch; z >= docks.island.launch; z -= 0.25) {
    assert.ok(floorAt(-1, z) < 0)
    assert.equal(safePoint(-1, z), false)
  }
  assert.equal(landing(-1, -28), null)
  assert.equal(inHarbor(-1, -28), false)
})

test('crystal island terrain matches physics and the dock connects to every vein and the temple', () => {
  const boxes = groundBoxes(true)
  for (const { x, z, height } of islandTiles) {
    const hit = boxes.filter((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)
    assert.equal(hit.length, 1)
    assert.ok(Math.abs(hit[0].h - 1 - height) < 1e-6)
    assert.equal(floorAt(x, z), height)
  }
  const reachable = reachableFrom(docks.island)
  for (const point of [...veins, { x: -1, z: -51 }]) {
    assert.ok(reachable.some(([x, z]) => Math.hypot(point.x - x, point.z - z) < 1.5))
  }
  assert.equal(safePoint(-1, -55), false)
  assert.ok(placementError([], { ...base, x: -1, z: -51 }))
})

test('remote saves require both the boat and island discovery and never resume in water or dungeon walls', () => {
  const voyage = { ...initialVoyage, boat: true, discovered: true, relics: 4 }
  const state = { ...spawn, builds: [base], voyage }
  const island = { ...state, x: -1, z: -50.6, yaw: Math.PI }
  const dungeon = { ...state, x: 65, z: -44, yaw: 0.5 }
  assert.deepEqual(sanitize(island), island)
  assert.deepEqual(sanitize(dungeon), { ...dungeon, yaw: 0 })
  for (const place of [island, dungeon]) {
    for (const missing of ['boat', 'discovered']) {
      const locked = { ...voyage, [missing]: false }
      assert.deepEqual(sanitize({ ...place, voyage: locked }), { ...state, voyage: locked })
    }
  }
  assert.equal(zoneAt(dungeon.x, dungeon.z), 'cave')
  assert.ok(reachableFrom(dungeon).some(([x, z]) => x === 65 && z === -52))
  assert.ok(placementError([], { ...base, x: dungeon.x, z: dungeon.z }))
  for (const [x, z] of [
    [-1, -28],
    [57, -50],
    [73, -50],
    [65, -58],
    [65, -42],
  ]) {
    assert.equal(safePoint(x, z), false)
    assert.deepEqual(sanitize({ ...state, x, z }), state)
  }
})
