import { Bricks, type Kit } from './kit'
import { lighthouse, camp, dock } from './landmarks'
import { floorAt, random, sites, tiles } from './world'
import type { Resource } from './harvest'

export function palm(kit: Kit, s: number, a: number) {
  const dx = 0.59 * Math.sin(a),
    dz = 0.59 * Math.cos(a)
  for (let i = 0; i < 10; i++) {
    const u = i / 10,
      r = s * (0.45 - u * 0.18)
    kit.cylinder(
      u * dx * s,
      s * (i + 0.5) * 0.5,
      u * dz * s,
      r * 0.84,
      r,
      0.54 * s,
      i % 2 ? '#aa592d' : '#be713a',
      8,
    )
  }
  const x = dx * s,
    z = dz * s,
    h = 4.95 * s
  for (let i = 0; i < 9; i++) {
    const angle = a + (i * Math.PI * 2) / 9
    const c = ['#64b923', '#149747', '#8fcd24', '#2cad3b'][i % 4]
    const rise = i % 2 ? 0.5 : 0
    const profile = [
      [0, 0.04, 0.46],
      [0.67, 0.58 + rise, 0.79],
      [1.53, 0.62 + rise, 1.04],
      [2.36, 0.21 + rise, 0.83],
      [2.86, -0.52 + rise, 0.55],
      [3.06, -1.06 + rise, 0.32],
    ]
    for (let j = 0; j < 5; j++) {
      const [p, q, w] = profile[j],
        [r, t] = profile[j + 1]
      // Broad flat, stepped fronds, rotated in the radial plane.
      const dx = s * Math.sin(angle),
        dz = s * Math.cos(angle)
      kit.leaf(x + p * dx, h + s * q, z + p * dz, x + r * dx, h + s * t, z + r * dz, w * s, 0.205 * s, c)
    }
  }
  for (let i = 0; i < 3; i++)
    kit.box(
      x + Math.cos(a + i * 2) * 0.39 * s,
      h - 0.1 * s,
      z + Math.sin(a + i * 2) * 0.39 * s,
      0.49 * s,
      0.58 * s,
      0.49 * s,
      '#8f4422',
      i,
    )
}

function flower(k: Kit, color: string, a: number) {
  k.cylinder(0, 0.18, 0, 0.046, 0.052, 0.36, '#278332', 6)
  k.box(0.079, 0.16, 0, 0.24, 0.075, 0.16, '#319a2e', a)
  for (let j = 0; j < 5; j++)
    k.cylinder(Math.cos(j * 1.257) * 0.11, 0.38, Math.sin(j * 1.257) * 0.11, 0.094, 0.079, 0.1, color, 8)
  k.cylinder(0, 0.43, 0, 0.095, 0.1, 0.1, '#ffbf0b', 8)
}
export function makeIsland() {
  const set = new Bricks(),
    flowers = new Bricks(),
    rnd = random(94)
  const pick = (colors: string[]) => colors[Math.floor(rnd() * colors.length)]
  const greens = ['#82c637', '#86ca36', '#82c637', '#8bce39', '#77c134', '#86ca36']
  const sands = ['#fac474', '#ffcf81', '#ffcb77', '#ffd286', '#ffcf81']
  for (const { x, z, height: y, path, beach } of tiles) {
    const k = set.at(x, y, z)
    const color = beach ? pick(['#ffdc90', '#ffdf97', '#ffe29d']) : path ? pick(sands) : pick(greens)
    const diff = y - Math.min(floorAt(x - 1, z), floorAt(x + 1, z), floorAt(x, z + 1), floorAt(x, z - 1))
    if (diff > 0.27) {
      k.box(0, -0.52, 0, 1, 0.62, 1, beach ? '#e7a856' : '#b87037')
      if (diff > 0.8) k.box(0, -1.95, 0, 1, 2.28, 1, beach ? '#db9344' : '#95512f')
    }
    k.box(0, -0.132, 0, 0.999, 0.268, 0.999, color, 0, rnd() < (path ? 0.18 : beach ? 0.22 : 0.58))
    if (path || beach || sites.some((s) => Math.hypot(x - s.x, z - s.z) < 3.4)) continue
    if (rnd() < 0.087) {
      const c = pick(['#ffffff', '#ff4b35', '#ffc600', '#fffef6', '#ff709d'])
      flower(flowers.at(x, y, z), c, rnd())
      if (rnd() < 0.58) flower(flowers.at(x + 0.32, y, z - 0.34), c, 1)
      if (rnd() < 0.42) flower(flowers.at(x - 0.34, y, z - 0.25), '#fffdf2', 2)
    } else if (rnd() < 0.19) {
      for (let i = -1; i <= 1; i++)
        flowers
          .at(x, y, z)
          .beam(i * 0.09, 0, 0, i * 0.25, 0.23 + rnd() * 0.34, 0, 0.129, 0.16, i ? '#45a530' : '#61b62d')
    }
  }
  for (const site of sites) {
    const k = set.at(site.x, floorAt(site.x, site.z), site.z)
    ;({ lighthouse, camp, dock })[site.id](k)
  }
  // Wooden sign on the fork of the trail.
  const sign = set.at(3.26, floorAt(3.26, 3.8), 3.8)
  sign.box(0, 0.91, 0, 0.19, 1.85, 0.2, '#844322')
  for (const [i, side] of [
    [0, 1],
    [1, -1],
  ]) {
    const c = i ? '#d88637' : '#ffc452',
      y = 1.65 - i * 0.53
    sign.box(0, y, 0.17, 1.18, 0.42, 0.15, c)
    sign.box(0.57 * side, y, 0.17, 0.24, 0.27, 0.15, c)
    sign.box(0.72 * side, y, 0.17, 0.14, 0.13, 0.15, c)
    sign.box(0, y, 0.256, 0.53, 0.088, 0.04, '#85401e')
    sign.box(side * 0.255, y + 0.064, 0.256, 0.092, 0.07, 0.04, '#85401e')
    sign.box(side * 0.255, y - 0.064, 0.256, 0.092, 0.07, 0.04, '#85401e')
  }
  const island = set.finish()
  const plants = flowers.finish()
  island.add(plants)
  return { island, plants }
}

// Keep each destructible object separate from the static terrain and its neighbors.
export function makeSource(node: Resource, angle: number) {
  const set = new Bricks(),
    k = set.at()
  const { kind, scale: s, x, z } = node
  if (kind === 'tree') palm(k, s, angle)
  if (kind === 'rock') {
    k.box(0, 0.32 * s, 0, 1.42 * s, 0.72 * s, 1.4 * s, '#839aa5', 0, true)
    k.box(0.11, 0.88 * s, 0.04, s, 0.44 * s, 1.11 * s, '#acbac0', 0, true)
    k.box(-s * 0.76, 0.19 * s, 0, 0.6 * s, 0.45 * s, 0.7 * s, '#bac8c3')
  }
  if (kind === 'cache') {
    k.box(0, 0.16, 0, 1.48, 0.32, 1.48, '#db670f')
    k.box(0, 0.63, 0, 1.39, 0.67, 1.39, '#ffb606')
    k.box(0, 1.05, 0, 1.5, 0.27, 1.5, '#ffdd32', 0, true)
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2,
        dx = Math.sin(a),
        dz = Math.cos(a)
      for (const [offset, len, c] of [
        [0.705, 0.47, '#cd630d'],
        [0.737, 0.35, '#fff586'],
      ] as const)
        k.beam(
          dx * offset - 0.5 * dz * len,
          0.63 - len / 2,
          dz * offset + 0.5 * dx * len,
          dx * offset + 0.5 * dz * len,
          0.63 + len / 2,
          dz * offset - 0.5 * dx * len,
          Math.abs(dx) > 0.5 ? 0.055 : len,
          Math.abs(dz) > 0.5 ? 0.055 : len,
          c,
        )
    }
  }
  const g = set.finish()
  g.position.set(x, floorAt(x, z), z)
  g.userData.node = node
  if (kind === 'cache') {
    g.scale.setScalar(s)
    g.rotation.y = -0.23
  }
  return g
}

export function makeHorizon() {
  const set = new Bricks(),
    rnd = random(1337)
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.46) * Math.PI * 2) / 15,
      r = 39 + rnd() * 31
    if(Math.cos(a)<0&&Math.abs(Math.sin(a)*r)<19)continue
    const k = set.at(r * Math.sin(a), -0.48, r * Math.cos(a))
    const s = 0.5 + rnd() * 0.55
    k.box(0, -0.6, 0, 11 * s, 2, 8 * s, '#f1d494')
    k.box(0, 0.58, 0, 9 * s, 0.55, 7 * s, '#93ce42')
    for (let j = 0; j < 3; j++) {
      const h = (0.9 + rnd() * 6) * s
      k.box((j - 1) * 2, h / 2, 0, 2.9, h, 4, '#779fa1')
      k.box((j - 1) * 2, h, 0, 3, 0.6, 4.2, '#76bb43')
    }
    palm(k, s * 0.84, a)
  }
  return set.finish(false)
}

export function makeClouds() {
  const set = new Bricks(),
    rnd = random(17)
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2,
      r = 66 + rnd() * 38
    const k = set.at(Math.sin(a) * r, 6 + rnd() * 18, Math.cos(a) * r)
    const s = 0.8 + rnd() * 0.91
    for (let j = -2; j <= 2; j++) {
      const h = (1 + (2 - Math.abs(j)) * (1 + rnd())) * s
      k.box(
        j * 2.34 * s * Math.cos(a),
        h * 0.5,
        -j * 2.34 * s * Math.sin(a),
        2.5 * s,
        h,
        (3 + rnd() * 3) * s,
        '#fffefa',
        a,
      )
    }
  }
  const clouds = set.finish(false)
  clouds.traverse((child) => {
    if ('material' in child) Object.assign(child.material as object, { fog: false })
  })
  return clouds
}
