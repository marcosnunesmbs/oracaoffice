import * as THREE from 'three'

// The saved pitch is relative to the normal elevated view. A level pose from
// the old camera therefore opens at the same angle as a fresh visit.
// How far the camera trails the character: the wheel, +/− and the pad's zoom move it
// between close over the shoulder and a wide look around.
export const FOLLOW = { near: 1.6, far: 8, initial: 3.65 }
export const followDistance = (d: number | undefined) =>
  THREE.MathUtils.clamp(Number.isFinite(d) ? d! : FOLLOW.initial, FOLLOW.near, FOLLOW.far)
// The crosshair skips what lies between the camera and the character (the character itself).
export const aimNear = (distance: number) => distance - 0.3
const BELOW_EYE = 0.12
const SHOULDER = 0.34
const DEPRESSION = THREE.MathUtils.degToRad(25)
export const tilt = (pitch: number) => THREE.MathUtils.clamp(pitch, -Math.PI / 4, DEPRESSION - 0.06)

// yaw 0 faces +Z. Offset the whole sight line to the right of the avatar
// so that the centre reticle stays clear of its head even when looking down.
export function followCamera(camera: THREE.Camera, eye: THREE.Vector3, yaw: number, pitch: number, distance = FOLLOW.initial) {
  const down = DEPRESSION - tilt(pitch)
  const behind = distance * Math.cos(down)
  const s = Math.sin(yaw), c = Math.cos(yaw)
  const x = eye.x - c * SHOULDER, z = eye.z + s * SHOULDER
  camera.position.set(x - s * behind, eye.y - BELOW_EYE + distance * Math.sin(down), z - c * behind)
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
