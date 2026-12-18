import { memo, useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import * as T from 'three'
import { bounds, buildReach, missing, solids, type Build, type PieceKind } from './construction'
import { makePiece } from './pieceArt'
import { timeOfDay } from './adventure'
import { instanceMask } from './kit'
import { live, useGame, type DesignPlan, type Plan } from './play'
import { inspectBlueprint } from './blueprint'
import { clamp, floorAt, tiles } from './terrain'
import { orbit, point, pointer, preview } from './editor'

function useModel(kind: PieceKind) {
  const model = useMemo(() => makePiece(kind), [kind])
  useEffect(
    () => () =>
      model.traverse((child) => {
        if (child instanceof T.InstancedMesh) {
          child.dispose()
          child.geometry.dispose()
          child.material.dispose()
        }
      }),
    [model],
  )
  return model
}
function surface(group: T.Group) {
  return (group.children[0] as T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>).material
}
function box(b: Build) {
  const { x, y, z, w, d, h } = bounds(b)
  return new T.Box3(new T.Vector3(x - w / 2, y, z - d / 2), new T.Vector3(x + w / 2, y + h, z + d / 2))
}
const Piece = memo(function Piece({ b }: { b: Build }) {
  const model = useModel(b.kind)
  const { x, y, z } = bounds(b)
  const physics = useMemo(() => solids(b), [b])
  const interior = useMemo(
    () => (b.kind === 'cabin' ? { hide: instanceMask(model), side: '' } : null),
    [model, b.kind],
  )
  const test = useMemo(() => ({ aabb: box(b), ray: new T.Ray(), hit: new T.Vector3() }), [b])
  useFrame(({ camera }) => {
    const { aabb, ray, hit } = test
    const { plan } = useGame.getState()
    ray.origin.set(live.x, live.y + 1.15, live.z)
    ray.direction.subVectors(camera.position, ray.origin)
    const distance = ray.direction.length()
    ray.direction.normalize()
    const inside = interior && !plan && aabb.containsPoint(ray.origin)
    if (interior) {
      // Cut the roof and only the walls facing the camera while the player is indoors.
      const a = (-b.turn * Math.PI) / 2
      const dx = Math.cos(a) * ray.direction.x - Math.sin(a) * ray.direction.z
      const dz = Math.sin(a) * ray.direction.x + Math.cos(a) * ray.direction.z
      const sx = inside && Math.abs(dx) > 0.32 ? Math.sign(dx) : 0
      const sz = inside && Math.abs(dz) > 0.32 ? Math.sign(dz) : 0
      const side = inside ? [sx, sz].join() : ''
      if (side !== interior.side) {
        interior.side = side
        interior.hide((x, y, z) => !!inside && (y > 2.48 || (y > 0.15 && (x * sx > 1.74 || z * sz > 1.23))))
      }
    }
    const behind =
      !inside &&
      !plan &&
      (aabb.containsPoint(ray.origin) ||
        (ray.intersectBox(aabb, hit) !== null && hit.distanceTo(ray.origin) < distance))
    const mat = surface(model)
    if (b.kind === 'lamp') {
      const { night } = timeOfDay(useGame.getState().adventure.elapsed)
      mat.emissive.setRGB(0.63, 0.28, 0.04)
      mat.emissiveIntensity = night ? 0.6 : 0
    }
    if (mat.transparent !== behind) {
      mat.transparent = behind
      mat.opacity = behind ? 0.17 : 1
      mat.depthWrite = !behind
      mat.needsUpdate = true
    }
  })
  return (
    <>
      <primitive object={model} position={[x, y, z]} rotation-y={(-b.turn * Math.PI) / 2} />
      <RigidBody type="fixed" colliders={false}>
        {physics.map((p, i) => (
          <CuboidCollider key={i} args={[p.w / 2, p.h / 2, p.d / 2]} position={[p.x, p.y, p.z]} />
        ))}
      </RigidBody>
    </>
  )
})

function Ghost({ b, blocked }: { b: Build; blocked: boolean }) {
  const model = useModel(b.kind)
  const mat = surface(model)
  mat.transparent = true
  mat.opacity = blocked ? 0.43 : 0.79
  mat.emissive.set(blocked ? '#ef2137' : '#1a9c94')
  mat.emissiveIntensity = blocked ? 0.46 : 0.2
  model.children.forEach((mesh) => (mesh.castShadow = false))
  const { x, y, z } = bounds(b)
  return <primitive object={model} position={[x, y + 0.13, z]} rotation-y={(-b.turn * Math.PI) / 2} />
}

const Grid = memo(function Grid() {
  const lines = useMemo(() => {
    const positions: number[] = []
    for (const { x, z, height } of tiles) {
      if (Math.hypot(live.x - x, live.z - z) > buildReach + 0.5) continue
      const y = height + 0.1
      for (const a of [-0.5, 0.5]) {
        positions.push(x + a, y, z - 0.5, x + a, y, z + 0.5, x - 0.5, y, z + a, x + 0.5, y, z + a)
      }
    }
    return new Float32Array(positions)
  }, [])
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[lines, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#edffff" transparent opacity={0.37} depthWrite={false} />
    </lineSegments>
  )
})

function Cursor({ plan }: { plan: Plan }) {
  const state = useGame()
  const { build, reason } = preview(plan, state)
  const removing = plan.kind === 'remove'
  const p = build
    ? bounds(build)
    : { ...plan.cursor, w: 1, d: 1, h: 0, y: floorAt(plan.cursor.x, plan.cursor.z) }
  const blocked = !!reason
  const cost = build && !state.stock[build.kind] && missing(build.kind, state.inventory)
  const tint = blocked || removing ? '#ff3949' : cost ? '#ffd21c' : '#00ffbe'
  const showGhost = build && !removing && build.level < 6 && !(blocked && build.level > 0)
  const y = Math.max(-0.34, blocked && build ? floorAt(build.x, build.z) : p.y) + 0.115
  return (
    <>
      {showGhost && <Ghost b={build} blocked={blocked} />}
      <group position={[p.x, y, p.z]}>
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[p.w + 0.22, p.d + 0.22]} />
          <meshBasicMaterial transparent opacity={0.4} depthWrite={false} color={tint} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * (p.w / 2 + 0.09), 0.017, 0]}>
              <boxGeometry args={[0.09, 0.04, p.d + 0.26]} />
              <meshBasicMaterial color={tint} />
            </mesh>
            <mesh position={[0, 0.017, side * (p.d / 2 + 0.09)]}>
              <boxGeometry args={[p.w + 0.26, 0.04, 0.09]} />
              <meshBasicMaterial color={tint} />
            </mesh>
          </group>
        ))}
        {removing && build && (
          <mesh position={[0, p.h / 2, 0]} renderOrder={4}>
            <boxGeometry args={[p.w + 0.12, p.h + 0.1, p.d + 0.12]} />
            <meshBasicMaterial color="#ff2734" transparent opacity={0.37} depthWrite={false} />
          </mesh>
        )}
        {showGhost && (
          <group rotation-y={(-plan.turn * Math.PI) / 2}>
            <mesh position={[0, 0.08, (plan.turn % 2 ? p.w : p.d) / 2 + 0.42]} rotation-x={Math.PI / 2}>
              <circleGeometry args={[0.24, 3, Math.PI / 2]} />
              <meshBasicMaterial color="#ffffff" side={T.DoubleSide} />
            </mesh>
          </group>
        )}
      </group>
    </>
  )
}

function DesignGhost({ draft }: { draft: ReturnType<typeof inspectBlueprint> }) {
  const tint = draft.reason ? '#ff364d' : draft.next ? '#00ffbe' : '#ffd21c'
  return draft.parts.map((b, i) => {
    const p = bounds(b)
    return (
      <group key={i}>
        <Ghost b={b} blocked={!!draft.reason} />
        {b.level === 0 && (
          <mesh rotation-x={-Math.PI / 2} position={[p.x, p.y + 0.12, p.z]}>
            <planeGeometry args={[p.w + 0.14, p.d + 0.14]} />
            <meshBasicMaterial color={tint} transparent opacity={0.64} depthWrite={false} />
          </mesh>
        )}
      </group>
    )
  })
}

function EditorScene({ plan }: { plan: Plan | DesignPlan }) {
  const { builds, inventory, stock } = useGame()
  const draft = useMemo(
    () =>
      plan.kind === 'blueprint'
        ? inspectBlueprint(plan.draft.design, plan.cursor, plan.turn, { builds, inventory, stock }, live)
        : null,
    [plan, builds, inventory, stock],
  )
  const frame = useMemo(() => {
    if (!draft) return null
    const area = new T.Box3()
    for (const b of draft.parts) area.union(box(b))
    const size = area.getSize(new T.Vector3())
    return { center: area.getCenter(new T.Vector3()), width: Math.hypot(size.x, size.z), height: size.y }
  }, [draft])
  const boxes = useMemo(() => builds.map((b) => ({ b, aabb: box(b) })), [builds])
  const ray = useMemo(() => new T.Raycaster(), [])
  const level = plan.kind === 'blueprint' ? 0 : (preview(plan).build?.level ?? 0)
  useFrame(({ camera, size }) => {
    const { yaw, pitch, zoom } = orbit
    const { x, z } = frame?.center ?? orbit
    const portrait = size.width / size.height < 0.85
    const distance =
      zoom *
      (frame
        ? Math.max(
            6.6,
            ((frame.width * size.height) / size.width) * 1.16,
            Math.hypot(frame.width, frame.height) * 1.6,
          )
        : portrait
          ? Math.max(11.5, (5.4 * size.height) / size.width)
          : 9.2)
    const y = frame
      ? frame.center.y
      : Math.max(0, floorAt(x, z)) + (portrait ? 0.4 : 1) + Math.max(0, level - 2) * 0.72
    const span = Math.cos(pitch) * distance
    camera.position.set(x - Math.sin(yaw) * span, y + Math.sin(pitch) * distance, z + Math.cos(yaw) * span)
    camera.lookAt(x, y, z)
    // Keep the entire model above the bottom confirmation tray, without changing the play camera.
    if (frame) camera.translateY(-distance * Math.min(0.16, 94 / size.height))
    camera.updateMatrixWorld()
    if (!pointer.point) return
    ray.setFromCamera(new T.Vector2(pointer.point.x, pointer.point.z), camera)
    pointer.point = null
    const hit = new T.Vector3()
    let nearest = Infinity
    let cell = null
    for (const { aabb, b } of boxes) {
      if (!ray.ray.intersectBox(aabb, hit)) continue
      const dist = camera.position.distanceTo(hit)
      if (dist >= nearest) continue
      const p = bounds(b)
      nearest = dist
      cell = {
        x: clamp(Math.round(hit.x), b.x, b.x + p.w - 1),
        z: clamp(Math.round(hit.z), b.z, b.z + p.d - 1),
      }
    }
    for (const { x, z, height } of tiles) {
      const t = (height + 0.08 - ray.ray.origin.y) / ray.ray.direction.y
      if (t < 0 || t >= nearest) continue
      ray.ray.at(t, hit)
      if (Math.round(hit.x) === x && Math.round(hit.z) === z) {
        nearest = t
        cell = { x, z }
      }
    }
    if (!cell && ray.ray.direction.y < 0) {
      ray.ray.at((-0.42 - ray.ray.origin.y) / ray.ray.direction.y, hit)
      cell = { x: Math.round(hit.x), z: Math.round(hit.z) }
    }
    if (cell) point(cell)
  })
  return (
    <>
      <Grid />
      {plan.kind === 'blueprint' ? draft && <DesignGhost draft={draft} /> : <Cursor plan={plan} />}
    </>
  )
}

export function Construction() {
  const builds = useGame((s) => s.builds)
  const plan = useGame((s) => s.plan)
  return (
    <>
      {builds.map((b) => (
        <Piece key={[b.x, b.z, b.level, b.kind, b.turn].join()} b={b} />
      ))}
      {plan && <EditorScene plan={plan} />}
    </>
  )
}
