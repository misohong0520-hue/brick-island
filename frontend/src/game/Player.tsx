import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CapsuleCollider,
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier'
import * as T from 'three'
import { Explorer } from './Explorer'
import { VehicleModel } from './VehicleModel'
import { canDrive, updateTravel } from './travel'
import { docks } from './archipelago'
import { clamp, sea } from './terrain'
import { swing } from './survival'
import { insideWall, bounds } from './construction'
import { chime, input, live, notify, useGame, visit, strike } from './play'
import { blockers, floorAt, groundBoxes, safePoint, sites, resources } from './world'
import { nearest, sources, type Tool, type Resource, reach, slots } from './harvest'

const floors = [...groundBoxes(), ...groundBoxes(true)]
export function IslandColliders() {
  const depleted = useGame((s) => s.depleted)
  return (
    <RigidBody type="fixed" colliders={false}>
      {floors.map(({ x, z, w, d, h }, i) => (
        <CuboidCollider key={i} args={[w / 2, h / 2, d / 2]} position={[x, h / 2 - 1, z]} />
      ))}
      {blockers.map(({ x, z, w, d, h, round, resource }, i) => {
        if (resource && depleted[resource]) return null
        const position: [number, number, number] = [x, floorAt(x, z) + h / 2, z]
        return round ? (
          <CylinderCollider key={i} position={position} args={[h / 2, w / 2]} />
        ) : (
          <CuboidCollider key={i} position={position} args={[w / 2, h / 2, d / 2]} />
        )
      })}
    </RigidBody>
  )
}

const STEP = 1 / 60
// Pull the chase camera forward in front of tall obstacles, then tilt down to keep the avatar in frame.
function cameraReach(max: number, dx: number, dz: number, base: number, lift: number) {
  const { depleted, builds, ride } = useGame.getState()
  for (let d = 1.15; d < max; d += 0.26) {
    const u = live.x + dx * d,
      v = live.z + dz * d,
      h = base + lift * d
    if (
      floorAt(u, v) > h - 0.18 ||
      blockers.some(
        (b) =>
          b.h > 1.8 &&
          !(b.resource && depleted[b.resource]) &&
          Math.abs(u - b.x) < b.w * 0.5 + 0.27 &&
          Math.abs(v - b.z) < b.d * 0.5 + 0.27 &&
          floorAt(b.x, b.z) + b.h + 0.18 > h,
      ) ||
      (ride === 'car' &&
        builds.some((build) => {
          const b = bounds(build)
          return (
            Math.abs(u - b.x) < b.w * 0.5 + 0.25 &&
            Math.abs(v - b.z) < b.d * 0.5 + 0.25 &&
            b.y + b.h + 0.18 > h
          )
        }))
    )
      return Math.max(0.8, d - 0.29)
  }
  return max
}
export function Player() {
  const ride = useGame((s) => s.ride)
  const { world } = useRapier()
  const body = useRef<RapierRigidBody>(null!)
  const model = useRef<T.Group>(null!)
  const motion = useRef({
    seated: !!ride,
    speed: 0,
    airborne: false,
    vertical: 0,
    tool: 'axe' as Tool | 'blade' | null,
    swing: 0,
    armor: false,
  })
  const action = useRef<{ node: Resource; hit: boolean } | null>(null)
  const start = useGame((s) => s.checkpoint)!
  const pos = useMemo(
    () => new T.Vector3(start.x, ride === 'boat' ? sea : floorAt(start.x, start.z) + 0.027, start.z),
    [start, ride],
  )
  const ctrl = useRef<ReturnType<typeof world.createCharacterController> | null>(null)
  const state = useRef({
    facing: Math.PI - start.yaw,
    velX: 0,
    velZ: 0,
    grace: 0,
    jump: 0,
    focus: pos.y,
    battleView: 0,
    dist: input.distance,
  })
  useEffect(() => {
    const cc = world.createCharacterController(0.016)
    cc.enableAutostep(0.36, 0.18, false)
    cc.enableSnapToGround(0.34)
    ctrl.current = cc
    return () => {
      ctrl.current = null
      world.removeCharacterController(cc)
    }
  }, [world])
  useBeforePhysicsStep(() => {
    const cc = ctrl.current,
      rb = body.current
    if (!cc || !rb || !rb.numColliders() || useGame.getState().panel || useGame.getState().plan) return
    const key = (k: string) => +input.keys.has(k)
    const sx = key('KeyD') + key('ArrowRight') - key('KeyA') - key('ArrowLeft') + input.stickX
    const sz = key('KeyS') + key('ArrowDown') - key('KeyW') - key('ArrowUp') + input.stickY
    const strength =
      key('ShiftLeft') || key('ShiftRight') || Math.hypot(input.stickX, input.stickY) > 0.89 ? 7.65 : 4.5
    const scale = strength / Math.max(1, Math.hypot(sx, sz))
    const c = Math.cos(input.yaw),
      s = Math.sin(input.yaw)
    const m = motion.current,
      p = state.current
    if (ride) {
      const boat = ride === 'boat'
      const brake = input.jump || key('Space')
      input.jump = false
      input.yaw = (input.yaw + clamp(sx, -1, 1) * STEP * (boat ? 1.9 : 2.45)) % (2 * Math.PI)
      p.facing = Math.PI - input.yaw
      const desired = brake ? 0 : clamp(-sz, -0.52, 1) * (boat ? 7.4 : 10.8)
      m.speed = T.MathUtils.damp(m.speed, desired, brake ? 20 : sz ? 3 : 5, STEP)
      let x = live.x + Math.sin(input.yaw) * m.speed * STEP,
        z = live.z - Math.cos(input.yaw) * m.speed * STEP
      if (boat) {
        x = clamp(x, -16, 14)
        z = clamp(z, docks.island.launch, docks.home.launch)
        if (Math.hypot(x - live.x, z - live.z) < 0.0001) m.speed = 0
      } else {
        if (!canDrive(x, z, live.y)) {
          m.speed = 0
          return
        }
        live.safeX = x
        live.safeZ = z
      }
      const y = boat ? sea : floorAt(x, z) + 0.027
      rb.setNextKinematicTranslation({ x, y, z })
      Object.assign(live, { x, y, z })
      return
    }
    if (
      !sx &&
      !sz &&
      !input.jump &&
      !m.airborne &&
      m.vertical === 0 &&
      live.y - floorAt(live.x, live.z) < 0.13 &&
      p.grace > 0 &&
      p.jump <= 0 &&
      Math.hypot(p.velX, p.velZ) < 0.008
    ) {
      p.velX = p.velZ = m.speed = 0
      return
    }
    p.velX += ((sx * c - sz * s) * scale - p.velX) * 0.29
    p.velZ += ((sx * s + sz * c) * scale - p.velZ) * 0.29
    if (input.jump) {
      p.jump = 0.14
      input.jump = false
    }
    p.jump -= STEP
    if (p.jump > 0 && p.grace > 0) {
      m.vertical = 8.8
      p.grace = p.jump = 0
      chime(415)
    }
    m.vertical = Math.max(-19, m.vertical - 25 * STEP)
    cc.computeColliderMovement(rb.collider(0), { x: p.velX * STEP, y: m.vertical * STEP, z: p.velZ * STEP })
    const move = cc.computedMovement(),
      prev = rb.translation()
    if (cc.computedGrounded() && m.vertical <= 0) {
      p.grace = 0.095
      m.vertical = 0
    } else p.grace = Math.max(0, p.grace - STEP)
    m.airborne = p.grace === 0
    m.speed = Math.min(8, Math.hypot(move.x, move.z) / STEP)
    if (Math.hypot(p.velX, p.velZ) > 0.14) {
      const a = Math.atan2(p.velX, p.velZ) - p.facing
      p.facing += Math.atan2(Math.sin(a), Math.cos(a)) * 0.26
    }
    let x = prev.x + move.x,
      y = prev.y + move.y,
      z = prev.z + move.z
    if (y < -0.84) {
      x = live.safeX
      z = live.safeZ
      y = floorAt(x, z) + 0.08
      m.vertical = 0
      p.velX = p.velZ = 0
      notify('첨벙! 물가로 돌아왔어요')
    }
    rb.setNextKinematicTranslation({ x, y, z })
    Object.assign(live, { x, y, z })
    const game = useGame.getState()
    if (
      !m.airborne &&
      safePoint(x, z, game.depleted) &&
      !insideWall(game.builds, x, z) &&
      Math.abs(y - floorAt(x, z)) < 0.13
    ) {
      live.safeX = x
      live.safeZ = z
    }
    for (const site of sites) if (Math.hypot(x - site.tx, z - site.tz) < 2.36 && y >= -0.05) visit(site.id)
  })

  useFrame(({ camera, size }, dt) => {
    if (!model.current) return
    const p = state.current
    const { x, y, z } = live
    const game = useGame.getState()
    const t = Math.min(dt, 0.08)
    if (!game.panel && !game.plan) updateTravel()
    if (ride) {
      const sin = Math.sin(input.yaw),
        cos = Math.cos(input.yaw)
      motion.current.tool = null
      model.current.rotation.y = input.heading = p.facing
      if (ride === 'boat') model.current.position.y = 0.04 * Math.sin(performance.now() * 0.003)
      p.focus = T.MathUtils.damp(p.focus, y, 11, t)
      const sailing = ride === 'boat'
      const d = input.distance * (sailing ? 1 : 0.86)
      const elevation = 3.6 + input.pitch * d
      const reach = sailing ? d : cameraReach(d, -sin, cos, p.focus + 1, (elevation - 1) / d)
      p.dist = Math.min(reach, T.MathUtils.damp(p.dist, reach, 6, t))
      const offset = sailing && size.width > size.height ? 1.85 : 0
      camera.position.set(
        x - sin * p.dist + cos * offset,
        p.focus + elevation,
        z + cos * p.dist + sin * offset,
      )
      camera.lookAt(x + sin * 1.7, p.focus + (sailing && size.width > size.height ? 1.85 : 1), z - cos * 1.7)
      return
    }
    if (game.plan) {
      action.current = null
      motion.current.speed = motion.current.swing = 0
      p.velX = p.velZ = 0
      return
    }
    if (!game.panel) {
      const m = motion.current
      m.armor = game.adventure.armor
      const inReach = (n: Resource) =>
        !game.depleted[n.id] && Math.hypot(x - n.x, z - n.z) <= reach && Math.abs(y - floorAt(n.x, n.z)) < 1.5
      const close = nearest(resources, game.depleted, x, z)
      // Lock a partially mined object while in range. Otherwise pick the nearest.
      const locked = game.hits > 0 || action.current || input.strike
      const target =
        locked && game.target && inReach(game.target) ? game.target : close && inReach(close) ? close : null
      if (game.target !== target) useGame.setState({ target, hits: 0 })
      if (
        !swing.progress &&
        !action.current &&
        target &&
        !m.airborne &&
        (input.strike || input.gatherHeld || input.keys.has('KeyE'))
      ) {
        action.current = { node: target, hit: false }
        const tool = sources[target.kind].tool
        if (game.selected < 2) useGame.setState({ selected: tool === 'axe' ? 0 : 1 })
        m.swing = 0
      }
      input.strike = false
      const attack = action.current
      if (swing.progress) {
        action.current = null
        m.tool = game.adventure.blade ? 'blade' : 'axe'
        m.swing = swing.progress
        p.facing = swing.angle
      } else if (attack) {
        const { node } = attack
        m.tool = sources[node.kind].tool
        const angle = Math.atan2(node.x - x, node.z - z) - p.facing
        p.facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-30 * t))
        m.swing += t / 0.44
        if (!attack.hit && m.swing >= 0.45) {
          attack.hit = true
          if (target === node && !m.airborne) strike(node)
        }
        if (m.swing >= 1) {
          m.swing = 0
          action.current = null
        }
      } else {
        const slot = slots[game.selected]
        m.swing = 0
        m.tool = game.adventure.blade ? 'blade' : slot === 'axe' || slot === 'pick' ? slot : null
      }
    }
    model.current.rotation.y = p.facing
    input.heading = p.facing
    if (!game.ready) useGame.setState({ ready: true })
    if (game.zone === 'cave') {
      const zoom = size.width < size.height ? 1.22 : 1
      camera.position.set(65 + (x - 65) * 0.67, 7.4 * zoom, z + 6 * zoom)
      camera.lookAt(65 + (x - 65) * 0.78, 0.54, z - 2.2)
      return
    }
    p.focus = T.MathUtils.damp(p.focus, y, motion.current.airborne ? 4 : 13, t)
    const indoors = game.builds.some((b) => {
      if (b.kind !== 'cabin') return false
      const p = bounds(b)
      return Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2 && y < p.y + 2.5
    })
    p.battleView = T.MathUtils.damp(p.battleView, typeof game.encounter === 'number' ? 1 : 0, 6, t)
    const targetY = p.focus + (indoors ? 1.35 : 2.46 - p.battleView * 0.86)
    const sin = Math.sin(input.yaw),
      cos = Math.cos(input.yaw),
      pitch = indoors ? Math.max(0.55, input.pitch) : Math.max(input.pitch, p.battleView * 0.64),
      lift = Math.sin(pitch),
      span = Math.cos(pitch)
    const dist = cameraReach(
      indoors ? Math.min(5, input.distance) : input.distance,
      -sin * span,
      cos * span,
      targetY,
      lift,
    )
    p.dist = Math.min(dist, T.MathUtils.damp(p.dist, dist, 6, t))
    const close = indoors ? 0 : 1 - T.MathUtils.smoothstep(p.dist, 1, 4.1)
    camera.position.set(
      x - sin * p.dist * span,
      targetY + lift * p.dist + close * 3.3,
      z + cos * p.dist * span,
    )
    camera.lookAt(x, targetY - close, z)
  })
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={pos}>
      <CapsuleCollider args={[0.61, 0.34]} position={[0, 0.95, 0]} />
      <group ref={model}>
        {ride && <VehicleModel kind={ride} motion={motion} />}
        <Explorer motion={motion} />
      </group>
    </RigidBody>
  )
}
