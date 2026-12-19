import * as THREE from 'three'

// The saved pitch is relative to the normal elevated view. A level pose from
// the old camera therefore opens at the same angle as a fresh visit.
const FOLLOW_DISTANCE = 3.65
export const AIM_NEAR = FOLLOW_DISTANCE - 0.3
const BELOW_EYE = 0.12
const SHOULDER = 0.34
const DEPRESSION = THREE.MathUtils.degToRad(25)
export const tilt = (pitch: number) => THREE.MathUtils.clamp(pitch, -Math.PI / 4, DEPRESSION - 0.06)

// yaw 0 faces +Z. Offset the whole sight line to the right of the avatar
// so that the centre reticle stays clear of its head even when looking down.
export function followCamera(camera: THREE.Camera, eye: THREE.Vector3, yaw: number, pitch: number) {
  const down = DEPRESSION - tilt(pitch)
  const behind = FOLLOW_DISTANCE * Math.cos(down)
  const s = Math.sin(yaw), c = Math.cos(yaw)
  const x = eye.x - c * SHOULDER, z = eye.z + s * SHOULDER
  camera.position.set(x - s * behind, eye.y - BELOW_EYE + FOLLOW_DISTANCE * Math.sin(down), z - c * behind)
  camera.lookAt(x, eye.y - BELOW_EYE, z)
  camera.updateMatrixWorld()
}

// Aim a shoulder-offset camera at a point relative to the player's eyes.
export function facePoint(dx: number, dy: number, dz: number) {
  const along = Math.sqrt(Math.max(0, dx * dx + dz * dz - SHOULDER * SHOULDER))
  return {
    yaw: Math.atan2(dx, dz) + Math.atan2(SHOULDER, along),
    pitch: tilt(DEPRESSION + Math.atan2(dy + BELOW_EYE, along)),
  }
}
