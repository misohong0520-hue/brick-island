import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeSource } from './island'
import { clamp, floorAt, random, resources } from './world'
import { reach, sources, type Resource } from './harvest'
import { orbit } from './editor'
import { input, live, notify, useGame, type Impact } from './play'

const colors = {
  tree: ['#934821', '#ffaf52', '#57cb30', '#b4ec3d'],
  rock: ['#5e768e', '#a6bfce', '#f1f7fa', '#829dad'],
  cache: ['#ff9708', '#ffdc0e', '#fff397', '#ffbf18'],
}

// Simulate a burst only on impact. Large break pieces arc back into the player's pack.
function Burst() {
  const parts = useRef<T.InstancedMesh>(null!)
  const anim = useRef({ event: null as Impact | null, age: 0 })
  const piece = useMemo(() => new T.Object3D(), [])
  const geo = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 1, 0.12), [])
  useFrame((_, dt) => {
    const { impact, panel } = useGame.getState(),
      fx = anim.current,
      mesh = parts.current
    if (panel) return
    if (fx.event !== impact) {
      fx.event = impact
      fx.age = 0
    }
    if (!impact) {
      mesh.count = 0
      return
    }
    const { node, received } = impact
    const duration = received ? 0.89 : 0.34
    if (fx.age >= duration) {
      mesh.count = 0
      return
    }
    const t = fx.age / duration
    const magnet = received ? clamp((t - 0.46) / 0.54, 0, 1) ** 2 : 0
    const scale = (received ? 0.23 : 0.13) * (1 - t ** 5)
    mesh.count = received ? 22 : 6
    const ground = floorAt(node.x, node.z)
    for (let i = 0; i < mesh.count; i++) {
      const angle = i * 2.4
      const r = (0.25 + t * (1.38 + (i % 4) * 0.41)) * (received ? 1 : 0.63)
      const y = ground + 0.55 + Math.sin(t * Math.PI) * (received ? 1.26 + (i % 5) * 0.35 : 0.57) - t * 0.41
      piece.position.set(
        T.MathUtils.lerp(node.x + Math.cos(angle) * r, live.x, magnet),
        T.MathUtils.lerp(y, live.y + 1.15, magnet),
        T.MathUtils.lerp(node.z + Math.sin(angle) * r, live.z, magnet),
      )
      piece.rotation.set(t * 6 + angle, t * 4 + angle, t * 9)
      piece.scale.set(scale * (1 + (i % 2) * 0.5), scale * 0.68, scale)
      piece.updateMatrix()
      mesh.setMatrixAt(i, piece.matrix)
      if (t === 0) mesh.setColorAt(i, new T.Color(colors[node.kind][i % 4]))
    }
    if (mesh.instanceColor && t === 0) mesh.instanceColor.needsUpdate = true
    mesh.instanceMatrix.needsUpdate = true
    fx.age += Math.min(dt, 0.08)
  })
  return (
    <instancedMesh ref={parts} args={[geo, undefined, 22]} frustumCulled={false}>
      <meshStandardMaterial roughness={0.32} />
    </instancedMesh>
  )
}
export function Sources() {
  const groups = useMemo(() => {
    const rnd = random(547)
    return resources.map((node) => makeSource(node, rnd() * Math.PI * 2))
  }, [])
  const fx = useRef({ event: null as Impact | null, age: 0, time: 0 })
  const circle = useRef<T.Group>(null!)
  const stars = useRef<T.Group>(null!)
  const arm = useMemo(() => new T.Vector3(), []),
    crown = useMemo(() => new T.Vector3(), [])
  const ray = useMemo(() => new T.Raycaster(), [])
  useEffect(
    () => () =>
      groups.forEach((group) =>
        group.traverse((child) => {
          if (child instanceof T.InstancedMesh) {
            child.geometry.dispose()
            child.material.dispose()
            child.dispose()
          }
        }),
      ),
    [groups],
  )
  useFrame(({ camera }, dt) => {
    const { target, panel, impact, depleted, plan } = useGame.getState()
    if (panel) return
    const anim = fx.current
    if (impact !== anim.event) {
      anim.event = impact
      anim.age = 0
    }
    anim.time += Math.min(dt, 0.08)
    const shake = impact && !impact.received ? Math.max(0, 1 - anim.age / 0.24) : 0
    const focus=plan?orbit:live
    const focusY=(plan?floorAt(orbit.x,orbit.z):live.y)+1
    arm.set(camera.position.x - focus.x, camera.position.y - focusY, camera.position.z - focus.z)
    for (const group of groups) {
      const node: Resource = group.userData.node
      group.visible = !depleted[node.id]
      if (!group.visible) continue
      if (node.kind === 'tree' && node !== target) {
        crown.set(node.x - focus.x, group.position.y + 4.95 * node.scale - focusY, node.z - focus.z)
        const t = clamp(crown.dot(arm) / arm.lengthSq(), 0, 1)
        group.visible = crown.addScaledVector(arm, -t).length() > 3.24 * node.scale
      }
      const hit = impact?.node === node ? shake : 0
      group.rotation.z = Math.sin(anim.age * 45) * hit * (node.kind === 'tree' ? 0.086 : 0.22)
      const mat = (group.children[0] as T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>).material
      mat.emissive.setRGB(1, 0.64, 0.12)
      mat.emissiveIntensity = hit * 0.75 + (target === node ? 0.11 + 0.054 * Math.sin(anim.time * 6) : 0)
    }
    anim.age += Math.min(dt, 0.08)
    circle.current.visible = !!target
    if (target) {
      circle.current.position.set(target.x, floorAt(target.x, target.z) + 0.11, target.z)
      circle.current.scale.setScalar(
        (target.kind === 'tree' ? 0.85 : 1.21) * target.scale * (1 + 0.035 * Math.sin(anim.time * 6)),
      )
    }
    stars.current.children.forEach((star, i) => {
      const node = star.userData.node as Resource
      star.visible = !depleted[node.id]
      star.scale.setScalar(0.19 * (0.55 + 0.45 * Math.sin(i * 1.1 + anim.time * 4)))
      star.quaternion.copy(camera.quaternion)
      star.rotateZ(Math.sin(anim.time + i) * 0.4)
    })
    if (input.tap) {
      ray.setFromCamera(new T.Vector2(input.tap.x, input.tap.y), camera)
      input.tap = null
      const hit = ray.intersectObjects(
        groups.filter((g) => g.visible),
        true,
      )[0]
      const node: Resource | undefined = hit?.object.parent?.userData.node
      if (node) {
        if (Math.hypot(node.x - live.x, node.z - live.z) > reach)
          notify(sources[node.kind].name + '에 더 가까이 가세요')
        else {
          if (node !== target) useGame.setState({ target: node, hits: 0 })
          input.strike = true
        }
      }
    }
  })
  return (
    <>
      {groups.map((g) => (
        <primitive key={g.uuid} object={g} />
      ))}
      <group ref={circle}>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.94, 1, 36]} />
          <meshBasicMaterial color="#fffbae" side={T.DoubleSide} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1, 1.06, 36]} />
          <meshBasicMaterial color="#ffb000" side={T.DoubleSide} />
        </mesh>
      </group>
      <group ref={stars}>
        {resources
          .filter((n) => n.kind === 'cache')
          .flatMap((n) =>
            [-1, 1].map((side) => (
              <group
                key={n.id + side}
                userData={{ node: n }}
                position={[n.x + 0.52 * side, floorAt(n.x, n.z) + 1.56 + 0.14 * side, n.z + 0.12]}
              >
                <mesh scale={[1, 0.19, 0.2]}>
                  <octahedronGeometry />
                  <meshBasicMaterial color="#fffde6" />
                </mesh>
                <mesh scale={[0.22, 1.4, 0.2]}>
                  <octahedronGeometry />
                  <meshBasicMaterial color="#fffde6" />
                </mesh>
              </group>
            )),
          )}
      </group>
      <Burst />
    </>
  )
}
