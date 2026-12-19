import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { OcclusionSystem } from '../src/occlusion.ts'

function makeWall(x: number, y: number, z: number, size: [number, number, number], opacity = 1) {
  const group = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({
    color: '#eeebe4',
    transparent: opacity < 1,
    opacity,
  })
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return { group, mesh, mat }
}

test('raycaster atenua apenas o obstáculo entre câmera e alvo e restaura o material original', () => {
  const sys = new OcclusionSystem(0.2, 12)
  const front = makeWall(0, 1.3, 0, [6, 2.6, 0.3])
  const behind = makeWall(0, 1.3, -8, [6, 2.6, 0.3])
  sys.register(front.group)
  sys.register(behind.group)

  const eye = new THREE.Vector3(0, 1.5, 5)
  const target = new THREE.Vector3(0, 1.0, -4)

  // Fade down to target opacity
  for (let i = 0; i < 60; i++) sys.update(eye, target, 0.05, true)

  assert.notEqual(front.mesh.material, front.mat, 'parede na frente deve usar clone translúcido')
  assert.equal((front.mesh.material as THREE.MeshStandardMaterial).transparent, true)
  assert.equal((front.mesh.material as THREE.MeshStandardMaterial).depthWrite, false)
  assert.ok(Math.abs((front.mesh.material as THREE.MeshStandardMaterial).opacity - 0.2) < 0.01)

  // Wall behind target must stay untouched with original material
  assert.equal(behind.mesh.material, behind.mat)
  assert.equal(behind.mat.transparent, false)
  assert.equal(behind.mat.opacity, 1)

  // Moving camera clear restores the exact original material
  eye.set(0, 6, -2)
  for (let i = 0; i < 60; i++) sys.update(eye, target, 0.05, true)
  assert.equal(front.mesh.material, front.mat)
  assert.equal(front.mat.opacity, 1)
  sys.dispose()
})

test('preserva a opacidade relativa de vidros e não clona materiais compartilhados globalmente', () => {
  const sys = new OcclusionSystem(0.2, 100)
  const group = new THREE.Group()
  const wallMat = new THREE.MeshStandardMaterial({ color: '#eeebe4', opacity: 1 })
  const glassMat = new THREE.MeshStandardMaterial({ color: '#a9cde0', transparent: true, opacity: 0.14 })
  const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 0.3), wallMat)
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 0.02), glassMat)
  glass.position.set(0, 0.2, 0.16)
  group.add(wall, glass)
  sys.register(group)

  const otherWall = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.3), wallMat)
  sys.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -5), 0.1, true)
  sys.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -5), 0.1, true)

  assert.equal(wallMat.opacity, 1, 'material original compartilhado não pode ser mutado')
  assert.equal(glassMat.opacity, 0.14, 'opacidade original do vidro não pode ser mutada')
  assert.equal(otherWall.material, wallMat)
  assert.ok((glass.material as THREE.MeshStandardMaterial).opacity < 0.14)
  sys.dispose()
})

test('modo desabilitado e reset() restauram opacidade sem afetar o alvo', () => {
  const sys = new OcclusionSystem(0.16, 12)
  const wall = makeWall(0, 1.3, 0, [6, 2.6, 0.3])
  const unregister = sys.register(wall.group)

  const eye = new THREE.Vector3(0, 1.5, 5)
  const target = new THREE.Vector3(0, 1.0, -4)
  sys.update(eye, target, 0.05, true)
  assert.notEqual(wall.mesh.material, wall.mat)

  sys.reset()
  assert.equal(wall.mesh.material, wall.mat)

  sys.update(eye, target, 0.05, false)
  assert.equal(wall.mesh.material, wall.mat)

  // Unregister restores and clears
  sys.update(eye, target, 0.05, true)
  assert.notEqual(wall.mesh.material, wall.mat)
  unregister()
  assert.equal(wall.mesh.material, wall.mat)
  assert.equal(sys.findOccluded(eye, target, true).size, 0)
})

test('terceira pessoa remove obstáculos que cobrem lados diferentes do personagem', () => {
  const sys = new OcclusionSystem()
  const left = makeWall(-0.2, 1, 2, [0.2, 1, 0.1])
  const right = makeWall(0.2, 1, 2, [0.2, 1, 0.1])
  sys.register(left.group)
  sys.register(right.group)
  const eye = new THREE.Vector3(0, 1, 4)
  const center = new THREE.Vector3(0, 1, 0)
  const sides = [new THREE.Vector3(-0.4, 1, 0), new THREE.Vector3(0.4, 1, 0)]
  assert.equal(sys.update(eye, center, 0, true).size, 0)
  assert.equal(sys.update(eye, sides, 0, true, 0).size, 2)
  for (const wall of [left, right]) assert.equal(wall.mesh.material.opacity, 0)
  sys.update(eye, center, 0, true)
  for (const wall of [left, right]) assert.equal(wall.mesh.material, wall.mat)
  sys.dispose()
})
