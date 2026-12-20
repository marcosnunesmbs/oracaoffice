// Procedural animation shared by every character (same skeleton in all kits).
import * as THREE from 'three'
import type { Goal } from './life'

export type Bones = Record<string, THREE.Object3D>
export const BONES = [
  'Hips',
  'Spine2',
  'Neck',
  'Head',
  ...['Left', 'Right'].flatMap((s) =>
    ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg'].map((b) => s + b),
  ),
]
export type Body = {
  sit: number // 0 standing, 1 on a chair
  low: number // extra crouch for bean bags
  walk: number // 0..1 walking blend
}
// Sets a rotation smoothly so gestures blend instead of snapping.
export function turn(o: THREE.Object3D, axis: 'x' | 'y' | 'z', value: number, dt: number, k = 10) {
  o.rotation[axis] = THREE.MathUtils.damp(o.rotation[axis], value, k, dt)
}
// debug.pulses forces every periodic gesture on (pose test page)
export const debug = { pulses: false }
export function pulse(t: number, period: number, length: number, offset = 0) {
  return debug.pulses || ((t + offset) % period) < length
}
// Seated typing pose: arm/forearm angles that put both hands on the keyboard.
export const TYPE = { arm: -0.93, fore: -0.62, open: 1.64, wrist: 0.1 }
// Procedural animation on the shared skeleton.
export function animate(
  b: Bones,
  body: Body,
  act: Goal['act'] | 'walk',
  t: number,
  dt: number,
  seed: number,
  social: { talking: boolean; laughing: boolean; waving: boolean } | null,
  // where to look instead of the activity's usual gaze (see `gaze`)
  look: Gaze | null = null,
) {
  const sit = body.sit,
    low = body.low,
    stride = Math.sin(t * 8 + (seed % 12)) * body.walk
  const { standing, carryPose, bag, pack, spade, held } = b.Hips.userData
  const free = sit < 0.15 && (act === 'walk' || act === 'watch' || act === 'chat')
  if (bag) bag.visible = free
  if (spade) spade.visible = free
  if (held) for (const o of held as THREE.Object3D[]) o.visible = free
  if (pack) pack.visible = sit < 0.15
  b.Hips.position.y = THREE.MathUtils.lerp(standing, 0.52, sit) - 0.2 * low
  b.Hips.rotation.z = act === 'watch' ? Math.sin(t * 0.7 + seed) * 0.03 : 0
  let spine = 0,
    spineY = 0,
    headX = 0,
    headY = Math.sin(t * 0.6 + (seed % 10)) * 0.12
  // hx: wrist tilt, only driven while typing (null leaves the bind pose alone)
  const arms: Record<'Left' | 'Right', { z: number; x: number; fx: number; hx: number | null }> = {
    Left: { z: -1.28, x: -0.05 - stride * 0.5, fx: -0.15, hx: null },
    Right: { z: 1.28, x: -0.05 + stride * 0.5, fx: -0.15, hx: null },
  }
  const both = (x: number, fx: number) => {
    arms.Left.x = arms.Right.x = x
    arms.Left.fx = arms.Right.fx = fx
  }
  // In this rig X swings a hanging arm forward/up; Z opens it sideways.
  const raiseRight = (wave: number) => {
    arms.Right.z = 0.95 + wave * 0.45
    arms.Right.x = -2.75
    arms.Right.fx = -0.35
  }
  const armsUp = () => {
    arms.Left.z = -1.0
    arms.Right.z = 1.0
    arms.Left.x = arms.Right.x = -2.85
    arms.Left.fx = arms.Right.fx = -0.2
  }
  const sec = seed % 9
  switch (act) {
    case 'type': {
      // Hands rest on the keyboard in front of the desk; each hand taps in its own
      // bursts (typing, a short pause to think, typing again) so it never looks like a loop.
      both(TYPE.arm, TYPE.fore)
      arms.Left.z = -TYPE.open
      arms.Right.z = TYPE.open
      const burst = (phase: number) =>
        0.35 + 0.65 * Math.max(0, Math.sin(t * 1.9 + phase + (seed % 7)))
      for (const [side, phase, rate] of [
        ['Left', 0, 12.5],
        ['Right', 2.1, 14.5],
      ] as const) {
        const a = arms[side],
          k = burst(phase),
          tap = Math.sin(t * rate + phase * 3)
        a.fx += tap * 0.1 * k
        a.x += Math.sin(t * rate * 0.5 + phase) * 0.035 * k
        a.hx = TYPE.wrist + tap * 0.16 * k
      }
      headX = 0.14 + Math.sin(t * 0.9 + seed) * 0.03
      headY *= 0.4
      break
    }
    case 'ask':
      both(-0.52, -0.75)
      if (pulse(t, 5, 2.6, sec)) raiseRight(Math.sin(t * 9) * 0.45)
      headX = -0.1
      break
    case 'sleep':
      both(-0.35, -0.65)
      headX = 0.55
      headY = 0.15
      spine = 0.1 + Math.sin(t * 1.1) * 0.03
      break
    case 'relax':
      both(-0.3, -0.55)
      spine = -0.1
      headY = Math.sin(t * 0.35 + seed) * 0.45
      if (pulse(t, 26, 2.2, sec * 3)) {
        armsUp()
        spine = -0.2
      }
      break
    case 'game': {
      const win = pulse(t, 14, 1.4, sec)
      both(-0.95, -0.95)
      arms.Left.fx += Math.sin(t * 17) * 0.06
      arms.Right.fx += Math.sin(t * 19 + 1) * 0.06
      spine = 0.18 + Math.sin(t * 2.3) * 0.03
      headX = -0.08
      headY *= 0.3
      if (win) {
        armsUp()
        spine = -0.15
      }
      break
    }
    case 'coffee':
    case 'order': {
      const sip = pulse(t, 7, 1.6, sec)
      arms.Right.x = sip ? -0.95 : -0.35
      arms.Right.fx = sip ? -2.1 : -1.55
      if (act === 'order' && pulse(t, 9, 1.4, sec + 4)) {
        arms.Left.x = -1.3
        arms.Left.fx = -0.2
      }
      headX = sip ? -0.22 : 0.02
      break
    }
    case 'pingpong': {
      const hit = Math.sin(t * 3.4 + (seed % 2) * Math.PI)
      arms.Right.x = -0.7 + hit * 0.75
      arms.Right.fx = -0.9
      arms.Left.x = -0.4
      arms.Left.fx = -0.9
      spineY = hit * 0.22
      spine = 0.12
      break
    }
    case 'pool': {
      // Lean over the rail, steady the bridge hand, and stroke the cue smoothly.
      const cycle = (t * 0.45 + (seed % 2) * 0.5) % 1
      const stroke = cycle < 0.55 ? Math.sin((cycle / 0.55) * Math.PI * 2) * 0.22 : Math.sin(((cycle - 0.55) / 0.45) * Math.PI) * 0.45
      arms.Right.x = -0.55 - stroke * 0.65
      arms.Right.fx = -1.05 + stroke * 0.55
      arms.Left.x = -0.85
      arms.Left.fx = -0.65
      spine = 0.26 + Math.max(0, stroke) * 0.08
      spineY = -0.28
      headX = 0.14
      break
    }
    case 'read':
      both(-0.45, -1.55)
      headX = 0.35
      headY = Math.sin(t * 0.8) * 0.1
      break
    case 'write':
      arms.Right.x = -1.55 + Math.sin(t * 5) * 0.12
      arms.Right.z = 1.1 + Math.cos(t * 5) * 0.1
      arms.Right.fx = -0.35
      headX = -0.15
      break
    case 'watch':
      headY = Math.sin(t * 0.4 + seed) * 0.5
      break
  }
  if (social) {
    // conversation: gestures while talking, nods while listening
    if (social.talking) {
      arms.Left.x = -0.65 + Math.sin(t * 2.6 + seed) * 0.35
      arms.Left.fx = -1.25 + Math.sin(t * 3.1) * 0.35
      arms.Left.z = -1.15 + Math.sin(t * 1.7) * 0.15
      if (act !== 'coffee') {
        arms.Right.x = -0.6 + Math.sin(t * 2.2 + 1) * 0.35
        arms.Right.fx = -1.2 + Math.sin(t * 2.9 + 2) * 0.35
        arms.Right.z = 1.15 + Math.sin(t * 1.9 + 1) * 0.15
      }
      headY = Math.sin(t * 1.3 + seed) * 0.18
      headX = Math.sin(t * 2.4) * 0.05
    } else {
      headX = Math.max(0, Math.sin(t * 4.2)) * 0.2 // nodding
    }
    if (social.laughing) {
      spine = -0.18 + Math.sin(t * 22) * 0.05
      headX = -0.35
      arms.Left.x = -0.6
      arms.Left.fx = -1.2
    }
    if (social.waving) raiseRight(Math.sin(t * 10) * 0.5)
  }
  for (const [side, sign] of [
    ['Left', 1],
    ['Right', -1],
  ] as const) {
    const a = arms[side]
    if (side === 'Left' && bag?.visible && sit < 0.15) {
      // Keep a hanging bag clear of the hip, even during conversation.
      a.x = -0.04
      a.z = -1.35
      a.fx = 0
    }
    if (carryPose && side === 'Right' && !free) {
      // Release the fixed spade pose when sitting down.
      turn(b.RightArm, 'y', 0, dt)
      turn(b.RightForeArm, 'x', 0, dt)
      turn(b.RightForeArm, 'z', 0, dt)
      turn(b.RightHand, 'x', 0, dt)
      turn(b.RightHand, 'z', 0, dt)
    }
    turn(b[side + 'Arm'], 'z', a.z, dt)
    turn(b[side + 'Arm'], 'x', a.x, dt)
    // The forearm extends along local X in the T-pose, so elbow flexion
    // and wrist taps rotate around mirrored Y axes, not the forearm itself.
    turn(b[side + 'ForeArm'], 'y', sign * a.fx, dt)
    turn(b[side + 'Hand'], 'y', sign * (a.hx ?? 0), dt, 25)
    if (carryPose && free && side === 'Right') {
      for (const key of ['Arm', 'ForeArm', 'Hand']) {
        const angles = carryPose[key[0].toLowerCase() + key.slice(1)]
        b[side + key].rotation.fromArray(angles.map(THREE.MathUtils.degToRad))
      }
    }
    const legSwing = stride * sign * 0.52
    const stance = act === 'pingpong' ? 1 : act === 'pool' ? 0.75 : 0
    b[side + 'UpLeg'].rotation.x =
      -1.48 * sit - 0.3 * low + legSwing * (1 - sit) - 0.25 * stance
    b[side + 'Leg'].rotation.x =
      1.48 * sit + 0.55 * low + Math.max(0, -legSwing) + 0.4 * stance
  }
  if (look) {
    headY = look.yaw
    headX = -look.pitch
    spineY += look.spine
  }
  turn(b.Spine2, 'x', spine, dt, 6)
  turn(b.Spine2, 'y', spineY, dt, 8)
  turn(b.Head, 'x', headX, dt, 8)
  turn(b.Head, 'y', headY, dt, 4)
}

// ---- Looking at the user (third person) ----
export type Gaze = { yaw: number; pitch: number; spine: number }
const deg = Math.PI / 180
export const GAZE = { reach: 4, field: 100 * deg, head: 70 * deg, tilt: 25 * deg, spine: 30 * deg }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))
// Head and upper-body turn for a character at (x, z) facing `face` (0 = +Z),
// head at height `head`, to look at an eye at `eye`. The head turns up to 70°,
// the chest takes up to 30° more; null when the eye is too far or behind.
export function gaze(
  body: { x: number; z: number; face: number; head: number },
  eye: [number, number, number],
): Gaze | null {
  const dx = eye[0] - body.x,
    dz = eye[2] - body.z,
    flat = Math.hypot(dx, dz)
  if (flat > GAZE.reach) return null
  const rel = flat < 1e-6 ? 0 : wrap(Math.atan2(dx, dz) - body.face)
  if (Math.abs(rel) > GAZE.field) return null
  const yaw = clamp(rel, GAZE.head)
  return {
    yaw,
    spine: clamp(rel - yaw, GAZE.spine),
    pitch: clamp(Math.atan2(eye[1] - body.head, Math.max(flat, 0.3)), GAZE.tilt),
  }
}

export function angleDamp(from: number, to: number, k: number, dt: number) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI
  if (d < -Math.PI) d += Math.PI * 2
  return from + d * (1 - Math.exp(-k * dt))
}

