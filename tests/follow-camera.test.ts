import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { AIM_NEAR, facePoint, followCamera } from '../src/follow-camera.ts'

test('terceira pessoa segue atrás e acima, com o corpo inteiro no quadro inicial', () => {
  for (const aspect of [0.5, 1, 1.8]) {
    const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 700)
    for (const yaw of [0, Math.PI / 2, Math.PI, -0.4]) {
      const eye = new THREE.Vector3(-1, 1.6, 4)
      followCamera(camera, eye, yaw, 0)
      assert.ok(camera.position.y > 2.8)
      const ahead = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
      assert.ok(eye.clone().sub(camera.position).dot(ahead) > 3)
      for (const height of [0, 1, 1.95]) {
        const screen = eye.clone().setY(height).project(camera)
        assert.ok(screen.x < 0 && screen.x > -1)
        assert.ok(Math.abs(screen.y) < 1 && Math.abs(screen.z) < 1)
      }
      const before = camera.position.clone()
      const step = ahead.multiplyScalar(0.25)
      followCamera(camera, eye.add(step), yaw, 0)
      assert.ok(camera.position.distanceTo(before.add(step)) < 1e-6)
    }
  }
})

test('a mira deslocada do ombro alcança gato, cadeira e agente a partir do personagem', () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700)
  const eye = new THREE.Vector3(2, 1.6, -3)
  for (const [x, y, z] of [[0, 0.17, 1.1], [-1.2, 0.45, 0.6], [0.8, 1.1, -1.5]]) {
    const { yaw, pitch } = facePoint(x, y - eye.y, z)
    followCamera(camera, eye, yaw, pitch)
    const target = new THREE.Vector3(eye.x + x, y, eye.z + z)
    assert.ok(camera.position.distanceTo(target) > AIM_NEAR)
    target.project(camera)
    assert.ok(Math.hypot(target.x, target.y) < 1e-6)
  }
})

test('a inclinação extrema não inverte a câmera nem a coloca sob o assento', () => {
  const camera = new THREE.PerspectiveCamera()
  for (const pitch of [-10, 10]) {
    const eye = new THREE.Vector3(1, 0.85, 3)
    followCamera(camera, eye, 0, pitch)
    assert.ok(camera.position.y > eye.y)
    assert.ok(camera.position.z < eye.z)
    assert.ok(camera.getWorldDirection(new THREE.Vector3()).y < 0)
  }
})
