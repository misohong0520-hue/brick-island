import { useMemo, useEffect, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { makeVehicle } from './vehicleArt'
import type { Vehicle } from './voyage'
import { useGame } from './play'

export function VehicleModel({ kind, motion }: { kind: Vehicle; motion: RefObject<{ speed: number }> }) {
  const model = useMemo(() => makeVehicle(kind), [kind])
  const wake = useRef<T.Group>(null!)
  const wheels = useMemo(() => model.getObjectsByProperty('name', 'wheel'), [model])
  useEffect(
    () => () =>
      model.traverse((o) => {
        if (o instanceof T.InstancedMesh) {
          o.dispose()
          o.geometry.dispose()
          o.material.dispose()
        }
      }),
    [model],
  )
  useFrame(({ clock }, dt) => {
    if (useGame.getState().panel) return
    const { speed } = motion.current
    for (const wheel of wheels) wheel.rotation.x += (speed * Math.min(dt, 0.1)) / 0.38
    if (!wake.current) return
    wake.current.visible = Math.abs(speed) > 0.35
    wake.current.children.forEach((m, i) => {
      const t = (clock.elapsedTime * 1.42 + Math.floor(i / 2) / 10) % 1
      m.position.set((i % 2 ? 1 : -1) * (1 + t * 0.65), 0.075, -0.4 - t * (1 + Math.abs(speed) * 0.37))
      m.scale.setScalar((1 - t) * 0.75 + 0.3)
    })
  })
  return (
    <>
      <primitive object={model} />
      {kind === 'boat' && (
        <group ref={wake}>
          {Array.from({ length: 20 }, (_, i) => (
            <mesh key={i} rotation-y={i % 2 ? -0.24 : 0.24}>
              <boxGeometry args={[0.16, 0.04, 0.41]} />
              <meshBasicMaterial color="#c4fffd" />
            </mesh>
          ))}
        </group>
      )}
    </>
  )
}
