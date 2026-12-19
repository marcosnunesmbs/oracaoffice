import * as THREE from 'three'

type MatSwap = {
  mesh: THREE.Mesh
  original: THREE.Material | THREE.Material[]
  cloned: THREE.Material | THREE.Material[]
  unique: THREE.Material[]
  baseOpacity: number[]
}

export type OccluderUnit = {
  root: THREE.Object3D
  meshes: THREE.Mesh[]
  swaps: MatSwap[] | null
  active: boolean
  factor: number
}

const MIN_RAY_DIST = 0.3
const TARGET_PAD = 0.15

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) {
      meshes.push(obj)
    }
  })
  return meshes
}

function buildSwaps(meshes: THREE.Mesh[]): MatSwap[] {
  const byOriginal = new Map<THREE.Material, THREE.Material>()
  const cloneOne = (mat: THREE.Material): THREE.Material => {
    let copy = byOriginal.get(mat)
    if (!copy) {
      copy = mat.clone()
      copy.transparent = true
      copy.depthWrite = false
      copy.needsUpdate = true
      byOriginal.set(mat, copy)
    }
    return copy
  }
  return meshes.map((mesh) => {
    const original = mesh.material
    const cloned = Array.isArray(original) ? original.map(cloneOne) : cloneOne(original)
    const unique = Array.from(new Set(Array.isArray(cloned) ? cloned : [cloned]))
    const baseOpacity = unique.map((m) => m.opacity)
    return { mesh, original, cloned, unique, baseOpacity }
  })
}

function applyFactor(unit: OccluderUnit, factor: number) {
  if (factor >= 1) {
    if (unit.active && unit.swaps) {
      for (const swap of unit.swaps) swap.mesh.material = swap.original
      unit.active = false
    }
    return
  }
  if (!unit.swaps) unit.swaps = buildSwaps(unit.meshes)
  if (!unit.active) {
    for (const swap of unit.swaps) swap.mesh.material = swap.cloned
    unit.active = true
  }
  for (const swap of unit.swaps) {
    for (let i = 0; i < swap.unique.length; i++) {
      swap.unique[i].opacity = swap.baseOpacity[i] * factor
    }
  }
}

function releaseSwaps(unit: OccluderUnit) {
  if (!unit.swaps) return
  const disposed = new Set<THREE.Material>()
  for (const swap of unit.swaps) {
    swap.mesh.material = swap.original
    for (const mat of swap.unique) {
      if (!disposed.has(mat)) {
        disposed.add(mat)
        mat.dispose()
      }
    }
  }
  unit.swaps = null
  unit.active = false
  unit.factor = 1
}

/**
 * Manages raycasting between the camera and its target, fading any
 * registered occluder units (walls, buildings) that obstruct the line of sight.
 */
export class OcclusionSystem {
  readonly units = new Set<OccluderUnit>()
  private readonly meshToUnit = new Map<THREE.Mesh, OccluderUnit>()
  private meshes: THREE.Mesh[] = []
  private readonly raycaster = new THREE.Raycaster()
  private readonly dir = new THREE.Vector3()
  private dirty = false

  constructor(
    readonly minOpacity = 0.16,
    readonly speed = 12,
  ) {}

  register(root: THREE.Object3D): () => void {
    root.updateMatrixWorld(true)
    const unit: OccluderUnit = {
      root,
      meshes: collectMeshes(root),
      swaps: null,
      active: false,
      factor: 1,
    }
    this.units.add(unit)
    for (const mesh of unit.meshes) this.meshToUnit.set(mesh, unit)
    this.dirty = true
    return () => {
      if (!this.units.delete(unit)) return
      for (const mesh of unit.meshes) {
        if (this.meshToUnit.get(mesh) === unit) this.meshToUnit.delete(mesh)
      }
      releaseSwaps(unit)
      this.dirty = true
    }
  }

  private rebuildMeshList() {
    if (!this.dirty) return
    this.meshes = Array.from(this.meshToUnit.keys())
    this.dirty = false
  }

  findOccluded(eye: THREE.Vector3, target: THREE.Vector3, enabled: boolean): Set<OccluderUnit> {
    const out = new Set<OccluderUnit>()
    if (!enabled || !this.units.size) return out
    this.dir.subVectors(target, eye)
    const dist = this.dir.length()
    if (dist <= MIN_RAY_DIST) return out
    this.dir.divideScalar(dist)
    this.rebuildMeshList()
    if (!this.meshes.length) return out
    this.raycaster.set(eye, this.dir)
    this.raycaster.near = 0.05
    this.raycaster.far = Math.max(0.05, dist - TARGET_PAD)
    const hits = this.raycaster.intersectObjects(this.meshes, false)
    for (const hit of hits) {
      const unit = this.meshToUnit.get(hit.object as THREE.Mesh)
      if (unit) out.add(unit)
    }
    return out
  }

  update(eye: THREE.Vector3, target: THREE.Vector3 | THREE.Vector3[], dt: number, enabled: boolean, opacity = this.minOpacity): Set<OccluderUnit> {
    const occluded = new Set<OccluderUnit>()
    for (const point of Array.isArray(target) ? target : [target]) {
      for (const hit of this.findOccluded(eye, point, enabled)) occluded.add(hit)
    }
    const stepDt = Math.min(Math.max(dt, 0), 0.1)
    for (const unit of this.units) {
      const goal = occluded.has(unit) ? opacity : 1
      if (unit.factor === goal) continue
      const next = stepDt > 0 ? THREE.MathUtils.damp(unit.factor, goal, this.speed, stepDt) : goal
      unit.factor = Math.abs(next - goal) < 0.002 ? goal : next
      applyFactor(unit, unit.factor)
    }
    return occluded
  }

  reset() {
    for (const unit of this.units) {
      unit.factor = 1
      applyFactor(unit, 1)
    }
  }

  dispose() {
    for (const unit of this.units) releaseSwaps(unit)
    this.units.clear()
    this.meshToUnit.clear()
    this.meshes = []
    this.dirty = false
  }
}
