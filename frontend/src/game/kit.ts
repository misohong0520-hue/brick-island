import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export interface Kit {
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    yaw?: number,
    studs?: boolean,
  ): void
  beam(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d: number,
    c: string,
  ): void
  leaf(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    d: number,
    c: string,
  ): void
  cylinder(
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
    c: string,
    sides?: number,
  ): void
}

// Each shape shares one geometry and material, including tiles and studs of different colors.
export class Bricks {
  private batches = new Map<string, { geo: T.BufferGeometry; transforms: T.Matrix4[]; tints: T.Color[] }>()
  private add(
    id: string,
    shape: () => T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    q = new T.Quaternion(),
  ) {
    if (!this.batches.has(id)) this.batches.set(id, { geo: shape(), transforms: [], tints: [] })
    const b = this.batches.get(id)!
    b.transforms.push(new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d)))
    b.tints.push(new T.Color(color))
  }
  at(ox = 0, oy = 0, oz = 0): Kit {
    const brick = () => new RoundedBoxGeometry(1, 1, 1, 1, 0.052)
    const up = new T.Vector3(0, 1, 0)
    return {
      box: (x, y, z, w, h, d, c, yaw = 0, studs = false) => {
        this.add(
          'box',
          brick,
          x + ox,
          y + oy,
          z + oz,
          w,
          h,
          d,
          c,
          new T.Quaternion().setFromAxisAngle(up, yaw),
        )
        if (!studs) return
        const nx = Math.floor(w * 2 + 0.06),
          nz = Math.floor(d * 2 + 0.06)
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < nz; j++) {
            const dx = (i - (nx - 1) / 2) * 0.5,
              dz = (j - (nz - 1) / 2) * 0.5
            this.add(
              'stud',
              () => new T.CylinderGeometry(0.142, 0.15, 0.09, 10),
              x + ox + dx * Math.cos(yaw) + dz * Math.sin(yaw),
              y + oy + h / 2 + 0.04,
              z + oz + dz * Math.cos(yaw) - dx * Math.sin(yaw),
              1,
              1,
              1,
              c,
            )
          }
      },
      beam: (ax, ay, az, bx, by, bz, w, d, c) => {
        const v = new T.Vector3(bx - ax, by - ay, bz - az)
        const length = v.length()
        this.add(
          'box',
          brick,
          ox + (ax + bx) / 2,
          oy + (ay + by) / 2,
          oz + (az + bz) / 2,
          w,
          length,
          d,
          c,
          new T.Quaternion().setFromUnitVectors(up, v.normalize()),
        )
      },
      leaf: (ax, ay, az, bx, by, bz, w, d, c) => {
        const along = new T.Vector3(bx - ax, by - ay, bz - az)
        const length = along.length()
        along.normalize()
        const right = new T.Vector3().crossVectors(up, along).normalize()
        const normal = new T.Vector3().crossVectors(right, along)
        const basis = new T.Matrix4().makeBasis(right, along, normal)
        this.add(
          'box',
          brick,
          ox + (ax + bx) / 2,
          oy + (ay + by) / 2,
          oz + (az + bz) / 2,
          w,
          length + 0.11,
          d,
          c,
          new T.Quaternion().setFromRotationMatrix(basis),
        )
      },
      cylinder: (x, y, z, t, b, h, c, sides = 12) => {
        const ratio = t / b
        this.add(
          'cyl' + sides + ':' + ratio.toFixed(2),
          () => new T.CylinderGeometry(ratio, 1, 1, sides),
          x + ox,
          y + oy,
          z + oz,
          b,
          h,
          b,
          c,
        )
      },
    }
  }
  finish(shadows = true) {
    const group = new T.Group()
    const mat = new T.MeshStandardMaterial({ roughness: 0.6 })
    for (const [id, { geo, transforms, tints }] of this.batches) {
      const mesh = new T.InstancedMesh(geo, mat, transforms.length)
      transforms.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, tints[i])
      })
      mesh.castShadow = shadows && id !== 'stud'
      mesh.receiveShadow = shadows
      group.add(mesh)
    }
    return group
  }
}

/** Retain original instance transforms so hidden decorations can reappear without rebuilding the island. */
export function instanceMask(group: T.Group) {
  const meshes: { mesh: T.InstancedMesh; source: Float32Array }[] = []
  group.traverse((mesh) => {
    if (mesh instanceof T.InstancedMesh)
      meshes.push({ mesh, source: new Float32Array(mesh.instanceMatrix.array) })
  })
  const hidden = new T.Matrix4().makeTranslation(0, -100, 0)
  return (hide: (x: number, y: number, z: number) => boolean) => {
    for (const { mesh, source } of meshes) {
      mesh.instanceMatrix.array.set(source)
      for (let i = 0; i < mesh.count; i++) {
        const j = i * 16 + 12
        if (hide(source[j], source[j + 1], source[j + 2])) mesh.setMatrixAt(i, hidden)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
