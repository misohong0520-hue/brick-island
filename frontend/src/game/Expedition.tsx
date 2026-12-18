import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { Bricks, instanceMask } from './kit'
import { islandTiles, trees, veins } from './archipelago'
import { floorAt, random } from './terrain'
import { makeRuins, makeCavern, makeVein } from './expeditionArt'
import { palm } from './island'
import { useGame } from './play'
import { Guardian } from './Guardian'

function useArt(make: () => T.Group) {
  const root = useMemo(make, [make])
  useEffect(
    () => () =>
      root.traverse((o) => {
        if (o instanceof T.InstancedMesh) {
          o.dispose()
          o.geometry.dispose()
          o.material.dispose()
        }
      }),
    [root],
  )
  return root
}
function makeShore() {
  const set = new Bricks(),
    rnd = random(3848)
  for (const { x, z, height, pier } of islandTiles) {
    const k = set.at(x, height, z)
    if (pier) {
      k.box(0, -0.15, 0, 1, 0.3, 1, z % 2 ? '#c07c4a' : '#dc9454', 0, true)
      if (x !== -1 && z % 2) {
        const side = x === 0 ? 1 : -1
        k.cylinder(side * 0.48, -0.25, 0, 0.135, 0.145, 1.28, '#724544')
        k.cylinder(side * 0.48, 0.39, 0, 0.158, 0.158, 0.12, '#ffdc77')
      }
      continue
    }
    const path = Math.abs(x + 1) <= 1 && z >= -53
    const color =
      height === 0
        ? '#ffe599'
        : path
          ? '#eed999'
          : height < 0.5
            ? '#7edf8e'
            : rnd() < 0.5
              ? '#37c697'
              : '#42cc9b'
    k.box(0, -0.62, 0, 1, 0.88, 1, '#956349')
    k.box(0, -0.135, 0, 1, 0.27, 1, color, 0, !path || rnd() < 0.4)
    if (!path && height && rnd() < 0.12) {
      k.box(0, 0.13, 0, 0.31, 0.22, 0.31, '#147d79', 0.32)
      k.cylinder(0, 0.31, 0, 0.16, 0.12, 0.15, rnd() < 0.45 ? '#ffd74d' : '#ff709e')
    }
  }
  for (const [x, z, s] of trees) palm(set.at(x, floorAt(x, z), z), s, rnd() * 6)
  for (const z of [-23, -28, -33])
    for (const x of [-4, 2]) {
      const k = set.at(x, -0.4, z)
      k.cylinder(0, 0.1, 0, 0.33, 0.39, 0.35, '#ff622a')
      k.cylinder(0, 0.35, 0, 0.23, 0.26, 0.22, '#fff7cd')
      k.cylinder(0, 0.51, 0, 0.2, 0.21, 0.15, '#ff7032')
    }
  const root = set.finish()
  const ruins = makeRuins()
  ruins.position.set(-1, floorAt(-1, -55), -55)
  root.add(ruins)
  return root
}
function Vein({ index }: { index: number }) {
  const rock = useArt(makeVein)
  const visible = useGame((s) => s.voyage.veins[index] <= s.adventure.elapsed)
  const { x, z } = veins[index]
  return <primitive object={rock} visible={visible} position={[x, floorAt(x, z), z]} />
}
function makeRoom() {
  const floor = new Bricks()
  for (let x = -8; x <= 8; x++)
    for (let z = -8; z <= 8; z++) {
      const edge = Math.max(Math.abs(x), Math.abs(z))
      const rune = Math.abs(x) + Math.abs(z) === 6
      const color = edge === 8 ? '#342856' : rune ? '#54659c' : (x + z) % 2 ? '#484574' : '#524c7a'
      const k = floor.at(x, 0, z)
      k.box(0, -0.22, 0, 1, 0.44, 1, color, 0, edge > 6)
      if (rune) k.box(0, 0.014, 0, 0.21, 0.024, 0.21, '#48dedf', Math.PI / 4)
      if (z === 7 && Math.abs(x) < 2) k.box(0, 0.045, 0, 0.82, 0.08, 0.8, '#18d6c5')
    }
  const root = floor.finish()
  const walls = makeCavern()
  // Cut away the foreground wall to keep the player visible all the way to the exit.
  instanceMask(walls.children[2] as T.Group)((_, y) => y > 0.65)
  root.add(walls)
  return root
}
function Chamber() {
  const room = useArt(makeRoom)
  const sun = useMemo(() => {
    const light = new T.DirectionalLight('#d8edff', 1.8)
    light.position.set(62, 11, -44)
    light.target.position.set(65, 0, -50)
    light.castShadow = true
    Object.assign(light.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 40 })
    light.shadow.normalBias = 0.025
    light.shadow.mapSize.set(1024, 1024)
    return light
  }, [])
  useEffect(() => () => sun.dispose(), [sun])
  return (
    <>
      <color attach="background" args={['#14122e']} />
      <fog attach="fog" args={['#22154b', 13, 34]} />
      <hemisphereLight args={['#ccd6ff', '#ac80ff', 1.25]} />
      <primitive object={sun} />
      <primitive object={sun.target} />
      <pointLight position={[65, 4, -55]} color="#6cf5ff" intensity={55} distance={11} />
      <pointLight position={[60, 3, -48]} color="#fd69ff" intensity={44} distance={10} />
      <pointLight position={[70, 4, -47]} color="#ff8142" intensity={50} distance={10} />
      <primitive object={room} position={[65, 0, -50]} />
      <Guardian />
    </>
  )
}
export function Expedition() {
  const cave = useGame((s) => s.zone === 'cave')
  const shore = useArt(makeShore)
  if (cave) return <Chamber />
  return (
    <>
      <primitive object={shore} />
      {veins.map((_, i) => (
        <Vein key={i} index={i} />
      ))}
    </>
  )
}
