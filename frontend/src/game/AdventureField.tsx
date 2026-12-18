import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { makeChest, makeCritter } from './adventureArt'
import { timeOfDay } from './adventure'
import { attackPower } from './voyage'
import { advance, distance, freeNest, lineClear, nests, safeZone, type Encounter } from './encounters'
import { input, live, useGame, chime, notify } from './play'
import { chests, floorAt, safePoint } from './terrain'
import { insideWall } from './construction'
import { stepClock, swing, takeHit, victory } from './survival'

function disposeArt(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.InstancedMesh) {
      obj.dispose()
      obj.geometry.dispose()
      obj.material.dispose()
    }
  })
}
function Treasure({ chest }: { chest: (typeof chests)[number] }) {
  const open = useGame((s) => s.adventure.opened.includes(chest.id))
  const model = useMemo(() => makeChest(open), [open])
  const lid = useMemo(() => model.getObjectByName('lid')!, [model])
  const travel = useRef(open ? 1 : 0)
  const spark = useRef<T.Group>(null!)
  useEffect(() => () => disposeArt(model), [model])
  useFrame(({ camera, clock }, dt) => {
    if (open && travel.current < 1) {
      travel.current = Math.min(1, travel.current + dt * 2.4)
      lid.rotation.x = -1.79 * T.MathUtils.smootherstep(travel.current, 0, 1)
    }
    if (!spark.current) return
    spark.current.quaternion.copy(camera.quaternion)
    spark.current.children.forEach((obj, i) => {
      const t = clock.elapsedTime * 2.6 + i * 2
      obj.scale.setScalar(0.11 + 0.085 * Math.cos(t))
      obj.position.y = 1.3 + i * 0.13 + Math.sin(t) * 0.12
    })
  })
  return (
    <group scale={0.82} position={[chest.x, floorAt(chest.x, chest.z), chest.z]}>
      <primitive object={model} />
      {!open && (
        <group ref={spark}>
          {[-1, 1, 0].map((i) => (
            <group position-x={i * 0.48} key={i}>
              <mesh scale={[1, 0.18, 0.2]}>
                <octahedronGeometry />
                <meshBasicMaterial color="#fff398" />
              </mesh>
              <mesh scale={[0.18, 1, 0.2]}>
                <octahedronGeometry />
                <meshBasicMaterial color="#fffde4" />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  )
}

function createCrab(home: (typeof nests)[number], index: number) {
  const model = makeCritter(index)
  const shell: T.MeshStandardMaterial[] = []
  model.traverse((m) => {
    if (m instanceof T.InstancedMesh && !shell.includes(m.material)) shell.push(m.material)
  })
  return {
    model,
    shell,
    home,
    position: { ...home },
    active: false,
    hp: 64,
    charge: 0,
    cooldown: 0,
    flash: 0,
    left: model.getObjectByName('leftClaw')!,
    right: model.getObjectByName('rightClaw')!,
  }
}
type Crab = ReturnType<typeof createCrab>
function Enemy({ crab }: { crab: Crab }) {
  const group = useRef<T.Group>(null!),
    bar = useRef<T.Group>(null!),
    fill = useRef<T.Mesh>(null!)
  const warning = useRef<T.Mesh>(null!)
  useFrame(({ camera, clock }) => {
    const { active, position: p, model, hp, charge, flash } = crab
    group.current.visible = active
    if (!active) return
    const t = clock.elapsedTime * 5 + p.x
    group.current.position.set(p.x, floorAt(p.x, p.z) + 0.05, p.z)
    model.rotation.y = Math.atan2(live.x - p.x, live.z - p.z)
    model.rotation.z = Math.sin(t) * 0.055
    model.position.y = Math.sin(t * 1.4) * 0.038 + 0.14 * flash
    model.scale.set(1, 1 - 0.18 * charge + 0.12 * flash, 1)
    crab.left.rotation.x = Math.sin(t) * 0.18 - charge * 0.8
    crab.right.rotation.x = -Math.sin(t) * 0.18 - charge * 0.8
    for (const m of crab.shell) {
      m.emissive.setRGB(1, 0.22, 0.05)
      m.emissiveIntensity = flash * 0.92 + charge * 0.28
    }
    warning.current.visible = charge > 0
    warning.current.scale.setScalar(0.82 + charge * 0.85)
    bar.current.visible = distance(p, live) < 5.3 && !useGame.getState().plan
    bar.current.position.y = distance(p, live) < 2.65 ? 2.35 : 1.55
    bar.current.quaternion.copy(camera.quaternion)
    fill.current.scale.x = hp / 64
    fill.current.position.x = (hp / 64 - 1) * 0.54
  })
  useEffect(() => () => disposeArt(crab.model), [crab])
  return (
    <group ref={group}>
      <primitive object={crab.model} />
      <mesh ref={warning} position-y={0.07} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.9, 1, 32]} />
        <meshBasicMaterial color="#ff4b24" transparent opacity={0.94} />
      </mesh>
      <group ref={bar} position-y={1.55}>
        <mesh>
          <planeGeometry args={[1.18, 0.19]} />
          <meshBasicMaterial color="#112946" />
        </mesh>
        <mesh ref={fill} position-z={0.012}>
          <planeGeometry args={[1.08, 0.105]} />
          <meshBasicMaterial color="#ff5053" />
        </mesh>
      </group>
    </group>
  )
}

function Slash() {
  const arc = useRef<T.Group>(null!)
  const glow = useRef<T.MeshBasicMaterial>(null!)
  useFrame(() => {
    const t = swing.progress
    arc.current.visible = t > 0.18 && t < 0.78
    if (!arc.current.visible) return
    arc.current.position.set(live.x, live.y + 1.18, live.z)
    arc.current.rotation.set(0.13, swing.angle + (t - 0.46) * 2.6, 0.21, 'YXZ')
    glow.current.opacity = Math.sin((Math.PI * (t - 0.18)) / 0.6) * 0.85
  })
  return (
    <group ref={arc}>
      <mesh rotation-x={Math.PI / 2}>
        <ringGeometry args={[1.46, 1.67, 32, 1, 0.52, 2.1]} />
        <meshBasicMaterial
          ref={glow}
          transparent
          depthWrite={false}
          side={T.DoubleSide}
          color="#fff8a8"
          blending={T.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
export function AdventureField() {
  const crabs = useMemo(() => nests.map(createCrab), [])
  const battle = useRef({ passed: 0, attack: -1, connected: false, guard: 0 })
  useEffect(
    () => () => {
      swing.progress = 0
    },
    [],
  )
  useFrame((_, delta) => {
    let state = useGame.getState()
    if (!state.ready || state.panel || document.hidden) return
    if (state.plan) {
      battle.current.attack = -1
      swing.progress = 0
      return
    }
    const dt = Math.min(0.15, delta),
      battleState = battle.current
    battleState.passed += dt
    if (battleState.passed >= 1) {
      battleState.passed -= 1
      stepClock()
      if (useGame.getState().reset !== state.reset) return
      state = useGame.getState()
    }
    if (state.ride || state.zone !== 'home') return
    const { adventure: a } = state
    const { night } = timeOfDay(a.elapsed)
    const safe = safeZone(live, state.builds)
    battleState.guard = Math.max(0, battleState.guard - dt)
    let encounter: Encounter = null,
      closest = 2.65
    for (const [i, c] of crabs.entries()) {
      if (a.respawns[i] > a.elapsed) {
        c.active = false
        continue
      }
      const p = c.position
      if (
        !c.active ||
        !safePoint(p.x, p.z, state.depleted) ||
        insideWall(state.builds, p.x, p.z) ||
        safeZone(p, state.builds)
      ) {
        const start = freeNest(c.home, state)
        if (!start) {
          c.active = false
          continue
        }
        Object.assign(p, start)
        c.hp = 64
        c.active = true
        c.charge = c.flash = 0
        c.cooldown = 0.85
      }
      c.flash = Math.max(0, c.flash - dt * 4)
      c.cooldown = Math.max(0, c.cooldown - dt)
      const d = distance(live, p)
      const pursuing = !safe && d < (night ? 7 : 4.2) && distance(live, c.home) < 8
      const close = d <= 2.65 && Math.abs(live.y - floorAt(p.x, p.z)) < 1.35 && lineClear(p, live, state)
      if (!safe && close && d < closest) {
        encounter = i
        closest = d
      }
      if (pursuing && d < 1.72 && close) {
        if (!c.cooldown) {
          c.charge += dt / 0.72
          if (c.charge >= 1) {
            c.charge = 0
            c.cooldown = 1.25
            if (!battleState.guard) {
              takeHit()
              if (useGame.getState().reset !== state.reset) return
              battleState.guard = 0.74
            }
          }
        }
      } else {
        c.charge = 0
        if (pursuing) advance(p, live, (night ? 2.15 : 1.55) * dt, state)
        else if (distance(p, c.home) > 0.35) advance(p, c.home, 0.85 * dt, state)
      }
    }
    if (encounter === null) {
      const box = chests.find(
        (n) =>
          !a.opened.includes(n.id) && distance(n, live) < 2.35 && Math.abs(live.y - floorAt(n.x, n.z)) < 1.3,
      )
      if (box) encounter = box.id
    }
    if (state.encounter !== encounter) {
      input.combatHeld = false
      useGame.setState({ encounter })
    }
    const requested = input.combat || input.combatHeld || input.keys.has('KeyF')
    if (requested && battleState.attack === -1) {
      if (typeof encounter === 'number') {
        battleState.attack = encounter
        battleState.connected = false
        swing.progress = 0.001
      } else if (input.combat) notify('게나 보물상자에 가까이 가세요')
    }
    input.combat = false
    if (battleState.attack < 0) return
    const enemy = crabs[battleState.attack],
      p = enemy.position
    swing.angle = Math.atan2(p.x - live.x, p.z - live.z)
    swing.progress += dt / 0.46
    if (!battleState.connected && swing.progress >= 0.45) {
      battleState.connected = true
      if (
        enemy.active &&
        !safe &&
        distance(live, p) < 2.85 &&
        Math.abs(live.y - floorAt(p.x, p.z)) < 1.6 &&
        lineClear(live, p, state)
      ) {
        enemy.hp = Math.max(0, enemy.hp - attackPower(a, state.voyage))
        enemy.flash = 1
        chime(190)
        if (!enemy.hp) {
          enemy.active = false
          victory(battleState.attack)
        }
      }
    }
    if (swing.progress >= 1) {
      battleState.attack = -1
      swing.progress = 0
    }
  })
  return (
    <>
      <Slash />
      {chests.map((chest) => (
        <Treasure key={chest.id} chest={chest} />
      ))}
      {crabs.map((c, i) => (
        <Enemy key={i} crab={c} />
      ))}
    </>
  )
}
