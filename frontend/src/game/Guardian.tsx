import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { makeGuardian } from './expeditionArt'
import { chime, input, live, notify, useGame } from './play'
import { swing, takeHit } from './survival'
import { slayGuardian } from './travel'
import { attackPower, bossMax } from './voyage'
import { guardianPosition } from './archipelago'

const reach = 3.5
const { clamp, smoothstep } = T.MathUtils
const normal = { speed: 1.9, trigger: 3.1, radius: 3.6, windup: 1.05, power: 24, delay: 1.12, tone: 175 }
const enraged = { speed: 2.8, trigger: 3.65, radius: 4.3, windup: 0.74, power: 32, delay: 0.76, tone: 247 }

function createGuardian() {
  const model = makeGuardian()
  const surfaces = new Set<T.MeshStandardMaterial>()
  model.traverse((mesh) => {
    if (mesh instanceof T.InstancedMesh) surfaces.add(mesh.material)
  })
  model.rotation.order = 'YXZ'
  return {
    model,
    surfaces,
    left: model.getObjectByName('leftArm')!,
    right: model.getObjectByName('rightArm')!,
    shard: new T.Object3D(),
  }
}

function freshFight() {
  return {
    x: 65,
    z: -52,
    hp: bossMax,
    time: 0,
    flash: 0,
    cooldown: 0.7,
    charge: 0,
    wave: 0,
    slam: normal,
    warned: false,
  }
}

type Fight = ReturnType<typeof freshFight>

function attack(p: Fight, dt: number, distance: number) {
  const state = useGame.getState()
  if (input.combat && distance > reach) notify('수정 수호자에게 더 가까이 가세요')
  const requested = input.combat || input.combatHeld || input.keys.has('KeyF')
  input.combat = false
  if (!swing.progress && (!requested || distance > reach)) return
  swing.angle = Math.atan2(p.x - live.x, p.z - live.z)
  const previous = swing.progress
  swing.progress += dt / 0.46
  if (previous < 0.45 && swing.progress >= 0.45 && distance <= reach) {
    p.hp = Math.max(0, p.hp - attackPower(state.adventure, state.voyage))
    p.flash = 1
    if (!p.hp) {
      swing.progress = p.charge = p.wave = 0
      input.combatHeld = false
      slayGuardian()
      return
    }
    chime(p.hp > bossMax / 2 ? 392 : 523)
    if (state.bossHP && state.bossHP > bossMax / 2 && p.hp <= bossMax / 2) {
      notify('수호자가 분노했어요! 더 넓은 충격파를 조심하세요')
    }
    useGame.setState({ bossHP: p.hp })
  }
  if (swing.progress >= 1) swing.progress = 0
}

function pursue(p: Fight, dt: number) {
  const dx = live.x - p.x,
    dz = live.z - p.z
  const distance = Math.hypot(dx, dz)
  p.cooldown = Math.max(0, p.cooldown - dt)
  p.wave = Math.max(0, p.wave - dt / 0.36)
  // Lock both the footprint and the timing at windup, even if a hit changes the phase.
  if (p.charge > 0) {
    p.charge += dt / p.slam.windup
    if (p.charge >= 1) {
      p.charge = 0
      p.wave = 1
      p.cooldown = p.slam.delay
      chime(87)
      if (distance <= p.slam.radius && live.y < 0.45) takeHit(p.slam.power)
    }
  } else if (!p.wave) {
    // Keep a gap at melee range and leave the doorway and room walls clear.
    p.slam = p.hp <= bossMax / 2 ? enraged : normal
    const speed = p.slam.speed * dt
    const step = clamp(distance - 2.15, -speed, speed) / Math.max(distance, 0.001)
    p.x = clamp(p.x + dx * step, 58.5, 71.5)
    p.z = clamp(p.z + dz * step, -56.5, -43.5)
    if (!p.cooldown && distance <= p.slam.trigger) {
      p.charge = 0.001
      chime(p.slam.tone)
      if (!p.warned) {
        p.warned = true
        notify('붉은 원에서 벗어나거나 충격파를 점프로 피하세요')
      }
    }
  }
}

export function Guardian() {
  const rig = useMemo(createGuardian, [])
  const fight = useRef<Fight | null>(null)
  const root = useRef<T.Group>(null!)
  const danger = useRef<T.Group>(null!)
  const fill = useRef<T.MeshBasicMaterial>(null!)
  const pulse = useRef<T.Mesh>(null!)
  const wave = useRef<T.Mesh<T.RingGeometry, T.MeshBasicMaterial>>(null!)
  const sparks = useRef<T.InstancedMesh>(null!)

  useEffect(
    () => () => {
      swing.progress = 0
      const state = useGame.getState()
      if (state.bossHP !== null) useGame.setState({ bossHP: null })
      if (state.encounter === 3) useGame.setState({ encounter: null })
      rig.model.traverse((mesh) => {
        if (mesh instanceof T.InstancedMesh) {
          mesh.geometry.dispose()
          mesh.dispose()
        }
      })
      rig.surfaces.forEach((material) => material.dispose())
    },
    [rig],
  )

  useFrame((_, delta) => {
    const state = useGame.getState()
    if (!state.ready || state.zone !== 'cave' || state.panel || state.plan || document.hidden) return
    const dt = Math.min(delta, 0.1)
    const elapsed = state.adventure.elapsed
    if (!fight.current?.hp && elapsed >= state.voyage.bossReady && elapsed < 2147483647) {
      fight.current = freshFight()
      useGame.setState({ bossHP: bossMax })
    }
    const p = fight.current
    if (!p || (!p.hp && !p.flash)) {
      input.combat = false
      root.current.visible = false
      return
    }
    p.time += dt
    p.flash = Math.max(0, p.flash - dt / (p.hp ? 0.3 : 0.9))
    if (p.hp) {
      const distance = Math.hypot(live.x - p.x, live.z - p.z)
      const encounter = distance <= reach ? 3 : null
      if (state.encounter !== encounter) {
        if (!encounter) input.combatHeld = false
        useGame.setState({ encounter })
      }
      attack(p, dt, distance)
      if (p.hp) pursue(p, dt)
    }

    const { model, left, right, surfaces, shard } = rig
    const {
      charge,
      flash,
      slam: { radius },
    } = p
    root.current.visible = true
    root.current.position.set(p.x, 0, p.z)
    guardianPosition.x = p.x
    guardianPosition.z = p.z
    model.visible = p.hp > 0
    const lift = smoothstep(charge, 0, 0.76)
    const slam = smoothstep(charge, 0.76, 1) + p.wave
    const sway = Math.sin(p.time * 5) * (1 - lift) * (1 - p.wave)
    model.rotation.y = Math.atan2(live.x - p.x, live.z - p.z)
    model.rotation.x = 0.18 * slam - 0.09 * (flash + lift)
    model.position.y = 0.075 * Math.abs(sway) + 0.22 * lift * (1 - slam)
    left.rotation.x = -2.35 * lift * (1 - slam) - 1.2 * slam + 0.22 * sway
    right.rotation.x = left.rotation.x - 0.44 * sway
    for (const material of surfaces) {
      material.emissive.setRGB(1, 0.15 + 0.56 * flash, 0.3 + 0.62 * flash)
      material.emissiveIntensity = flash * 1.25 + 0.38 * lift + (p.hp <= bossMax / 2 ? 0.13 : 0)
    }
    danger.current.visible = charge > 0
    danger.current.scale.setScalar(radius)
    fill.current.opacity = 0.18 + 0.33 * charge
    pulse.current.scale.setScalar(charge)
    wave.current.visible = p.wave > 0
    wave.current.scale.setScalar(radius * (1 - 0.85 * p.wave ** 2))
    wave.current.material.opacity = Math.min(1, p.wave * 2)

    // A short spark on contact becomes a wider shower of fragments on the final hit.
    const burst = sparks.current
    burst.visible = flash > 0
    if (!flash) return
    const t = 1 - flash
    burst.count = p.hp ? 8 : 24
    for (let i = 0; i < burst.count; i++) {
      const angle = i * 2.4
      const offset = (p.hp ? 1 : 0.4) + t * (p.hp ? 0.85 : 3.6)
      const y = 1.7 + t * ((i % 5) + 1) - (p.hp ? 2 : 7) * t * t
      shard.position.set(Math.sin(angle) * offset, y, Math.cos(angle) * offset)
      shard.rotation.set(i + 7 * t, angle, t * 9)
      shard.scale.setScalar(flash * (p.hp ? 0.12 : 0.32))
      shard.updateMatrix()
      burst.setMatrixAt(i, shard.matrix)
    }
    burst.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={root} visible={false}>
      <primitive object={rig.model} />
      <group ref={danger} position-y={0.09} rotation-x={-Math.PI / 2}>
        <mesh>
          <circleGeometry args={[1, 64]} />
          <meshBasicMaterial ref={fill} transparent depthWrite={false} color="#ff103c" />
        </mesh>
        <mesh>
          <ringGeometry args={[0.96, 1, 64]} />
          <meshBasicMaterial color="#ff354a" />
        </mesh>
        <mesh ref={pulse} position-z={0.004}>
          <ringGeometry args={[0.93, 1, 64]} />
          <meshBasicMaterial color="#ffce80" />
        </mesh>
      </group>
      <mesh ref={wave} position-y={0.13} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.85, 1, 64]} />
        <meshBasicMaterial transparent depthWrite={false} color="#ffcb67" blending={T.AdditiveBlending} />
      </mesh>
      <instancedMesh ref={sparks} args={[undefined, undefined, 24]} frustumCulled={false}>
        <octahedronGeometry />
        <meshBasicMaterial color="#fff4af" />
      </instancedMesh>
    </group>
  )
}
