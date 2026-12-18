'use client'

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useAuroraOutfit } from './shop'

type Tool = 'axe' | 'pick' | 'blade'
type Motion = {
  seated: boolean
  speed: number
  airborne: boolean
  vertical: number
  tool: Tool | null
  swing: number
  armor: boolean
}
type Vec = [number, number, number]

const skin = '#ffb271',
  hair = '#452a2a',
  ink = '#211d2b',
  cream = '#fff2cb'
const brass = '#ffbf21',
  navy = '#142c55',
  gold = '#ffda45',
  mint = '#13f2c9'
const hipHeight = 0.62,
  ankleHeight = 0.12,
  segment = 0.253
const sides = [-1, 1] as const
const tau = Math.PI * 2

// Bake the small pieces into one vertex-colored mesh per articulated part.
function makeExplorer(aurora: boolean) {
  const cap = aurora ? '#00dfb2' : '#ff4821'
  const trim = aurora ? navy : '#bb2922'
  const jacket = aurora ? '#1e3871' : '#147fe2'
  const jeans = aurora ? '#183253' : '#164586'
  const leather = aurora ? '#084d66' : '#854226'
  const root = new THREE.Group()
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 })
  const geometries: THREE.BufferGeometry[] = []

  function part(
    parent: THREE.Object3D,
    pivot: Vec,
    build: (tools: {
      box: (color: string, size: Vec, center: Vec, bevel?: number, rotation?: Vec) => void
      stud: (color: string, radius: number, height: number, center: Vec, axis?: 'y' | 'z' | 'x') => void
      compass: (radius: number, center: Vec, face: 'top' | 'front' | 'back') => void
    }) => void,
  ) {
    const pieces: THREE.BufferGeometry[] = []
    function paint(shape: THREE.BufferGeometry, color: string, center: Vec, rotation?: Vec) {
      const geo = shape.index ? shape.toNonIndexed() : shape
      if (rotation) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)))
      geo.translate(...center)
      const paint = new THREE.Color(color)
      const rgb = new Float32Array(geo.getAttribute('position').count * 3)
      for (let i = 0; i < rgb.length; i += 3) paint.toArray(rgb, i)
      geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
      pieces.push(geo)
    }
    build({
      box: (color, size, center, bevel = 0, rotation) => {
        const geo = bevel
          ? new RoundedBoxGeometry(...size, bevel > 0.08 ? 2 : 1, bevel)
          : new THREE.BoxGeometry(...size)
        paint(geo, color, center, rotation)
      },
      stud: (color, radius, height, center, axis = 'y') => {
        const shape = new THREE.CylinderGeometry(radius, radius, height, 16)
        if (axis === 'z') shape.rotateX(Math.PI / 2)
        if (axis === 'x') shape.rotateZ(Math.PI / 2)
        paint(shape, color, center)
      },
      compass: (radius, center, face) => {
        // The cap's crown is the most visible surface in the overhead camera.
        const rotation: Vec = [face === 'top' ? -Math.PI / 2 : face === 'back' ? Math.PI : 0, 0, 0]
        const disc = (r: number, z: number, color: string) => {
          const ring = new THREE.CylinderGeometry(r, r, 0.014, 24)
          paint(ring.rotateX(Math.PI / 2).translate(0, 0, z), color, center, rotation)
        }
        disc(radius, 0, brass)
        disc(radius * 0.85, 0.009, navy)
        const star = new THREE.Shape()
        for (let i = 0; i < 8; i++) {
          const angle = i * tau / 8
          const r = radius * (i % 2 ? 0.32 : 0.8)
          if (i === 0) star.moveTo(r, 0)
          else star.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
        }
        paint(new THREE.ShapeGeometry(star).translate(0, 0, 0.018), gold, center, rotation)
        disc(radius * 0.15, 0.02, mint)
      },
    })
    const geometry = mergeGeometries(pieces)
    geometries.push(geometry)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.position.set(...pivot)
    parent.add(mesh)
    return mesh
  }

  const torso = part(root, [0, 0, 0], ({ box, stud }) => {
    box(jeans, [0.585, 0.18, 0.38], [0, 0.04, 0], 0.05)
    box(jacket, [0.65, 0.56, 0.425], [0, 0.365, 0], 0.076)
    box(navy, [0.624, 0.077, 0.433], [0, 0.124, 0], 0.022)
    box(brass, [0.115, 0.075, 0.025], [0, 0.125, 0.22], 0.01)
    box(aurora ? gold : '#65b8ff', [0.025, 0.46, 0.016], [0, 0.375, 0.213])
    for (const side of sides) {
      box(leather, [0.097, 0.47, 0.07], [side * 0.222, 0.415, 0.19], 0.021)
      box(leather, [0.097, 0.061, 0.41], [side * 0.222, 0.625, 0], 0.021)
      box(brass, [0.107, 0.057, 0.079], [side * 0.222, 0.355, 0.197], 0.012)
    }
    stud(skin, 0.161, 0.19, [0, 0.66, 0])
    box(aurora ? mint : '#ff6731', [0.5, 0.087, 0.461], [0, 0.657, 0], 0.039)
    box(cap, [0.12, 0.153, 0.056], [0.023, 0.605, 0.223], 0.026, [0, 0, -0.39])
  })

  const bag = part(torso, [0, 0.39, -0.32], ({ box, stud, compass }) => {
    box(aurora ? navy : '#c06413', [0.606, 0.621, 0.32], [0, -0.016, 0.009], 0.071)
    box(aurora ? '#009a93' : brass, [0.596, 0.606, 0.295], [0, -0.001, -0.048], 0.068)
    box(aurora ? navy : '#e58112', [0.502, 0.234, 0.139], [0, -0.148, -0.192], 0.041)
    box(aurora ? cap : '#ffaf14', [0.476, 0.184, 0.091], [0, -0.16, -0.227], 0.029)
    box(leather, [0.421, 0.027, 0.018], [0, -0.112, -0.273])
    box(cream, [0.044, 0.071, 0.026], [-0.139, -0.133, -0.289], 0.009)
    box(aurora ? mint : '#ffdc46', [0.625, 0.249, 0.389], [0, 0.163, -0.051], 0.061)
    if (aurora) {
      for (const side of sides) {
        box(gold, [0.055, 0.262, 0.4], [side * 0.205, 0.163, -0.051], 0.023)
      }
      compass(0.121, [0, 0.144, -0.249], 'back')
    } else {
      box(leather, [0.109, 0.181, 0.045], [0, 0.085, -0.254], 0.019)
      stud('#fff1bc', 0.033, 0.019, [0, 0.054, -0.279], 'z')
    }
    box(aurora ? brass : '#129d99', [0.109, 0.254, 0.15], [-0.319, -0.08, -0.046], 0.037)
    stud(cream, 0.047, 0.056, [-0.321, 0.065, -0.046])
  })

  const head = part(torso, [0, 0.698, 0], ({ box, stud, compass }) => {
    box(skin, [0.802, 0.633, 0.739], [0, 0.311, 0.018], 0.143)
    box(hair, [0.832, 0.49, 0.434], [0, 0.361, -0.185], 0.106)
    for (const side of sides) {
      box(skin, [0.123, 0.176, 0.148], [side * 0.398, 0.245, 0.047], 0.057)
      box(hair, [0.111, 0.306, 0.225], [side * 0.361, 0.443, 0.136], 0.053)
      box(hair, [0.197, 0.123, 0.147], [side * 0.238, 0.134, -0.306], 0.052)
      box(hair, [0.101, 0.031, 0.021], [side * 0.165, 0.411, 0.386], 0.011, [0, 0, side * -0.12])
      box('#f7855c', [0.089, 0.042, 0.019], [side * 0.245, 0.206, 0.381], 0.009)
      box(hair, [0.071, 0.024, 0.015], [side * 0.065, 0.169, 0.39], 0.006, [0, 0, side * 0.49])
    }
    box(hair, [0.091, 0.026, 0.014], [0, 0.155, 0.39], 0.006)
    // Flipped-up fringe, snapback, and round cream patch.
    box(hair, [0.21, 0.122, 0.161], [0.13, 0.545, 0.325], 0.044, [0, 0, -0.185])
    box(cap, [0.913, 0.35, 0.855], [0, 0.675, -0.006], 0.134)
    box(trim, [0.913, 0.068, 0.859], [0, 0.52, -0.006], 0.032)
    box(trim, [0.829, 0.068, 0.413], [0, 0.494, 0.454], 0.033, [0.074, 0, 0])
    box(aurora ? mint : '#ff5e21', [0.843, 0.074, 0.423], [0, 0.514, 0.454], 0.035, [0.074, 0, 0])
    if (aurora) {
      compass(0.18, [0, 0.854, -0.014], 'top')
      compass(0.117, [0, 0.678, 0.426], 'front')
    } else {
      stud(trim, 0.066, 0.041, [0, 0.858, -0.014])
      stud(cream, 0.1, 0.036, [0, 0.668, 0.421], 'z')
      box(cap, [0.078, 0.078, 0.012], [0, 0.665, 0.44], 0.009, [0, 0, 0.785])
    }
    box(hair, [0.293, 0.124, 0.071], [0, 0.536, -0.41], 0.035)
    box(aurora ? gold : '#ff7136', [0.324, 0.074, 0.047], [0, 0.503, -0.448], 0.019)
    for (const i of [-1, 0, 1]) stud(trim, 0.014, 0.011, [i * 0.058, 0.503, -0.472], 'z')
    for (const side of sides) stud(aurora ? gold : trim, 0.022, 0.016, [side * 0.241, 0.684, -0.432], 'z')
  })
  const eyes = part(head, [0, 0.297, 0.392], ({ box, stud }) => {
    for (const side of sides) {
      box(ink, [0.081, 0.119, 0.034], [side * 0.167, 0, 0], 0.018)
      stud('#ffffff', 0.015, 0.009, [side * 0.167 - 0.012, 0.023, 0.017], 'z')
    }
  })

  const limbs = sides.map((side) => {
    const shoulder = part(torso, [side * 0.427, 0.539, 0], ({ box }) => {
      box(jacket, [0.23, 0.333, 0.292], [0, -0.062, 0], 0.065)
      box(aurora ? gold : '#88cffe', [0.237, 0.065, 0.286], [0, -0.19, 0], 0.023)
      if (aurora) box(mint, [0.237, 0.032, 0.297], [0, -0.11, 0], 0.012)
    })
    const elbow = part(shoulder, [0, -0.219, 0], ({ box, stud }) => {
      box(skin, [0.186, 0.265, 0.206], [0, -0.093, 0], 0.053)
      if (side === 1) {
        box(navy, [0.2, 0.063, 0.215], [0, -0.152, 0], 0.018)
        stud(cream, 0.043, 0.026, [0.104, -0.145, 0], 'x')
      }
      box(skin, [0.222, 0.195, 0.221], [0, -0.265, 0.016], 0.063)
      box(skin, [0.109, 0.109, 0.094], [-side * 0.055, -0.233, 0.114], 0.039)
    })
    const hip = part(root, [side * 0.158, 0, 0], ({ box }) => {
      box(jeans, [0.27, 0.333, 0.317], [0, -0.111, 0], 0.047)
      box(aurora ? jacket : '#255ba5', [0.286, 0.134, 0.174], [0.012 * side, -0.122, 0.005], 0.019)
    })
    const knee = part(hip, [0, -segment, 0], ({ box }) => {
      box(jeans, [0.251, 0.257, 0.282], [0, -0.079, 0], 0.047)
      box(aurora ? cap : '#3085d1', [0.274, 0.072, 0.291], [0, -0.126, 0], 0.018)
    })
    const shoe = part(knee, [0, -segment, 0], ({ box }) => {
      box(leather, [0.293, 0.194, 0.406], [0, 0.008, 0.048], 0.046)
      box(cream, [0.3, 0.064, 0.435], [0, -0.068, 0.056], 0.023)
      box('#392638', [0.299, 0.04, 0.432], [0, -0.1, 0.056], 0.016)
      box('#f4a12c', [0.107, 0.089, 0.036], [0, 0.057, -0.155], 0.01)
      box(cream, [0.205, 0.036, 0.077], [0, 0.094, 0.143], 0.013)
    })
    return { side, shoulder, elbow, hip, knee, shoe }
  })
  // The avatar looks down +Z, so its right hand is on the negative X side.
  const grip = new THREE.Group()
  grip.position.set(0, -0.265, 0.04)
  limbs[0].elbow.add(grip)
  function makeTool(kind: Tool) {
    const steel = '#5482ad'
    const silver = '#a6d6ef'
    const edge = '#eefeff'
    const accent = kind === 'pick' ? '#00c8df' : '#ff5521'
    const mesh = part(grip, [0, 0, 0], ({ box, stud }) => {
      box('#793c22', [0.113, 1.06, 0.127], [0, 0.312, 0], 0.021)
      box('#b9642f', [0.069, 0.4, 0.021], [0, 0.385, -0.058], 0.009)
      box('#4b2a22', [0.132, 0.368, 0.143], [0, -0.014, 0], 0.026)
      box(accent, [0.155, 0.067, 0.16], [0, -0.197, 0], 0.016)
      box(brass, [0.139, 0.051, 0.147], [0, 0.158, 0], 0.01)
      box(accent, [0.154, 0.143, 0.166], [0, 0.582, 0], 0.017)
      box(brass, [0.172, 0.052, 0.184], [0, 0.64, 0], 0.009)
      box(navy, [0.213, 0.222, 0.232], [0, 0.77, 0], 0.032)
      stud(brass, 0.058, 0.232, [0, 0.77, 0], 'x')
      stud(silver, 0.071, 0.041, [0, 0.889, 0])
      if (kind === 'axe') {
        box(steel, [0.165, 0.146, 0.112], [0, 0.77, -0.14], 0.02)
        box(silver, [0.178, 0.16, 0.065], [0, 0.77, -0.199], 0.012)
        box(steel, [0.177, 0.233, 0.172], [0, 0.761, 0.18], 0.016)
        box(silver, [0.151, 0.345, 0.15], [0, 0.732, 0.288], 0.019)
        box(edge, [0.116, 0.399, 0.08], [0, 0.715, 0.375], 0.015)
      } else {
        for (const side of sides) {
          box(steel, [0.178, 0.17, 0.221], [0, 0.758, side * 0.188], 0.018, [side * 0.16, 0, 0])
          box(silver, [0.132, 0.136, 0.207], [0, 0.706, side * 0.342], 0.014, [side * 0.48, 0, 0])
          box(edge, [0.084, 0.092, 0.155], [0, 0.617, side * 0.467], 0.012, [side * 0.73, 0, 0])
        }
      }
    })
    mesh.visible = false
    return mesh
  }
  const axe = makeTool('axe')
  const pick = makeTool('pick')
  const blade = part(grip, [0, 0, 0], ({ box, stud }) => {
    box(navy, [0.125, 0.46, 0.125], [0, 0, 0], 0.015)
    stud(brass, 0.097, 0.09, [0, -0.23, 0])
    box(brass, [0.19, 0.125, 0.54], [0, 0.23, 0], 0.032)
    box('#e6fcff', [0.102, 0.88, 0.216], [0, 0.72, 0], 0.016)
    box('#63bfea', [0.116, 0.86, 0.09], [0, 0.72, 0], 0.01)
    box('#e6fcff', [0.09, 0.154, 0.154], [0, 1.158, 0], 0.008, [Math.PI / 4, 0, 0])
    stud('#00c5da', 0.078, 0.215, [0, 0.235, 0], 'x')
  })
  const armor = part(torso, [0, 0.36, 0], ({ box, stud }) => {
    box('#066287', [0.69, 0.51, 0.47], [0, 0, 0], 0.05)
    box('#14cac4', [0.65, 0.28, 0.52], [0, 0.084, 0], 0.05)
    box(brass, [0.67, 0.07, 0.49], [0, -0.14, 0], 0.02)
    stud('#c2ffff', 0.106, 0.057, [0, 0.064, 0.28], 'z')
    for (const side of [-1, 1]) {
      box('#14abbd', [0.347, 0.19, 0.5], [0.44 * side, 0.244, 0], 0.05)
      box('#86ffea', [0.314, 0.073, 0.45], [0.44 * side, 0.36, 0], 0.018)
      stud(brass, 0.075, 0.067, [0.44 * side, 0.41, 0])
    }
  })
  root.position.y = hipHeight
  return {
    root,
    torso,
    head,
    eyes,
    bag,
    limbs,
    grip,
    axe,
    pick,
    blade,
    armor,
    dispose() {
      geometries.forEach((geometry) => geometry.dispose())
      material.dispose()
    },
  }
}

export function Explorer({ motion }: { motion: RefObject<Motion> }) {
  const aurora = useAuroraOutfit()
  const model = useMemo(() => makeExplorer(aurora), [aurora])
  const cycle = useRef({ time: 0, phase: 0, speed: 0, jump: 0, wasAirborne: false, landing: 0 })
  useEffect(() => () => model.dispose(), [model])
  useFrame((_, delta) => {
    const { airborne, vertical, speed, tool, swing: progress } = motion.current
    const { root, torso, head, eyes, bag, limbs, grip, axe, pick } = model
    const anim = cycle.current
    const dt = Math.min(delta, 0.075)
    anim.time += dt
    if (motion.current.seated) {
      root.position.set(0, 0.84, -0.1)
      torso.rotation.x = 0.08
      head.rotation.x = -0.08 + 0.018 * Math.sin(anim.time * 3)
      bag.visible = model.armor.visible = axe.visible = pick.visible = model.blade.visible = false
      for (const { side, hip, knee, shoulder, elbow } of limbs) {
        hip.rotation.x = -1.35
        knee.rotation.x = 1.35
        shoulder.rotation.set(-0.95, -side * 0.24, 0)
        elbow.rotation.x = -0.59
      }
      return
    }
    anim.speed = THREE.MathUtils.damp(anim.speed, Math.min(8, speed), 17, dt)
    anim.jump = THREE.MathUtils.damp(anim.jump, Number(airborne), 17, dt)
    if (anim.wasAirborne && !airborne) anim.landing = 1
    anim.landing = Math.max(0, anim.landing - 5 * dt)
    anim.wasAirborne = airborne

    const moving = Math.min(1, anim.speed / 2.4)
    const run = anim.speed / 8
    const onGround = 1 - anim.jump
    const walk = moving * onGround
    const breathe = Math.sin(anim.time * 2.85) * (1 - moving) * onGround
    const stride = 0.35 + run * 0.18
    const duty = 0.5 - run * 0.284
    anim.phase = (anim.phase + ((dt * anim.speed * duty) / stride) * onGround) % 1
    const sway = Math.cos(tau * anim.phase) * walk
    const bob = Math.cos((anim.phase - duty / 2) * tau * 2)
    const dip = Math.sin(anim.landing * Math.PI)
    const lift = THREE.MathUtils.clamp(vertical / 8, -1, 1)
    root.position.y = hipHeight + walk * (-0.035 - bob * 0.043) - dip * 0.088
    torso.rotation.set(0.17 * run + 0.17 * dip + 0.1 * anim.jump, 0.12 * sway, -0.046 * sway)
    torso.position.y = 0.009 * breathe
    head.rotation.x = -0.63 * torso.rotation.x + 0.019 * breathe
    head.rotation.y = -0.55 * torso.rotation.y + (1 - moving) * 0.081 * Math.sin(anim.time * 1.46)
    bag.position.y = 0.388 + 0.022 * walk * bob
    eyes.scale.y = 1 - 0.97 * Math.max(0, 1 - Math.abs((anim.time % 4.38) - 3.76) * 12)

    for (const { side, shoulder, elbow, hip, knee, shoe } of limbs) {
      const phase = (anim.phase + (side > 0 ? 0 : 0.5)) % 1
      const swing = Math.max(0, phase - duty) / (1 - duty)
      const arc = Math.sin(Math.PI * swing)
      const step = phase < duty ? 0.5 - phase / duty : -0.5 * Math.cos(Math.PI * swing)
      // Blend the ankle targets before solving both equal-length links. This keeps
      // the sole from dipping under the ground while the knees cushion a landing.
      const forward = stride * step * walk + anim.jump * (side > 0 ? 0.286 : -0.233)
      const footLift = arc * (0.11 + 0.115 * run) * walk + anim.jump * (side > 0 ? 0.16 : 0.2)
      const height = root.position.y - ankleHeight - footLift
      const bend = Math.acos(Math.min(1, Math.hypot(height, forward) / (2 * segment)))
      hip.rotation.x = -Math.atan2(forward, height) - bend
      knee.rotation.x = 2 * bend
      shoe.rotation.x =
        -hip.rotation.x -
        knee.rotation.x +
        arc * walk * (0.21 + 0.25 * run) +
        anim.jump * (side > 0 ? -0.14 : 0.72)
      shoulder.rotation.z = side * (0.07 + breathe * 0.016 + anim.jump * (1.15 - 0.4 * lift))
      shoulder.rotation.x = 0.12 + side * sway * (0.46 + 0.41 * run) + anim.jump * side * 0.44
      elbow.rotation.x = -0.24 - run * 0.56 - anim.jump * 0.22
    }

    axe.visible = tool === 'axe'
    pick.visible = tool === 'pick'
    model.blade.visible = tool === 'blade'
    model.armor.visible = motion.current.armor
    if (!tool) return

    // Wind up, make contact at 45% of the action, then let the wrist settle.
    // The same external clock drives the hit and the pose at any frame rate.
    const ease = THREE.MathUtils.smoothstep
    const strike = ease(progress, 0.21, 0.45)
    const wind = ease(progress, 0, 0.21) * (1 - strike)
    const hit = strike * (1 - ease(progress, 0.54, 1))
    const follow = ease(progress, 0.45, 0.55) * (1 - ease(progress, 0.55, 0.85))
    const rest = 1 - wind - hit
    const [right, left] = limbs
    const low = tool === 'pick' ? 0.16 : 0
    torso.rotation.x = torso.rotation.x * rest - 0.12 * wind + 0.19 * hit + 0.07 * follow
    torso.rotation.y = torso.rotation.y * rest - 0.26 * wind + 0.42 * hit
    torso.rotation.z += -0.09 * wind + 0.09 * hit
    head.rotation.y -= 0.7 * torso.rotation.y * (wind + hit)
    left.shoulder.rotation.x += -0.72 * wind + 0.85 * hit
    left.shoulder.rotation.z += 0.28 * wind + 0.22 * hit
    right.shoulder.rotation.x = (-0.24 - 0.36 * sway) * rest - 1.98 * wind - 1.21 * hit + 0.09 * follow
    right.shoulder.rotation.z = -(0.51 + anim.jump * 0.36) * rest - 0.6 * wind - 0.16 * hit
    right.elbow.rotation.x = -(0.78 + 0.18 * run) * rest - 0.68 * wind - 0.1 * hit
    grip.rotation.set(
      1.53 * rest + 2.39 * wind + (2.49 + low) * hit + 0.09 * follow,
      -0.82 * rest - 0.55 * wind - 0.12 * hit,
      0.98 * rest + 0.84 * wind + 0.17 * hit,
      'XZY',
    )
  })
  return <primitive object={model.root} />
}
