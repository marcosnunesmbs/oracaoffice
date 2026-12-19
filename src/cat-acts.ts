// What a cat does when you click it: two actions per cat, played on top of the
// kit's Idle (or Run/Arch) clip as small bone offsets. The cat rig's rest pose has
// no rotation (Y up, +Z forward), so bending a bone about X tips it forward/back:
// a positive angle swings a downward bone backwards and a forward bone down.
import * as THREE from 'three'
import type { CatModel } from './world'

export type CatAct = 'meow' | 'roll' | 'purr' | 'paw' | 'arch' | 'chase' | 'stretch' | 'groom'

/** The two things each cat does, alternating on every click. */
export const CAT_ACTS: Record<CatModel, [CatAct, CatAct]> = {
  'siamese-cat': ['meow', 'roll'],
  'ragdoll-cat': ['purr', 'paw'],
  'arched-black-cat': ['arch', 'chase'],
  'tabby-cat': ['stretch', 'groom'],
}

/** Offsets applied after the clip each frame. The mixer only rewrites a bone
 * when its clip value changes, so call `reset()` before `mixer.update()` to take
 * the previous frame's offsets back off (otherwise they pile up). */
export type CatRig = {
  bend(bone: string, x: number, y?: number, z?: number): void
  shift(bone: string, x: number, y: number, z: number): void
  reset(): void
}
/** Whole-body motion that bones can't do: rolling over, spinning after the tail. */
export type CatMove = { roll?: number; spin?: number; around?: [number, number] }

type Spec = {
  duration: number
  clip: 'idle' | 'run' | 'arch'
  /** turns to look at the user first */
  face: boolean
  pose?: (rig: CatRig, t: number, k: number) => CatMove | void
}

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x))
  return c * c * (3 - 2 * c)
}
/** 0 → 1 over `fade` seconds at both ends of [from, to]. */
export const window01 = (t: number, from: number, to: number, fade = 0.35) =>
  smooth((t - from) / fade) * smooth((to - t) / fade)
// a short open-and-close (jaw, ears) between a and b
const pulse = (t: number, a: number, b: number) => (t > a && t < b ? Math.sin((Math.PI * (t - a)) / (b - a)) : 0)

// Sitting: front raised, hips down, hind legs folded under, front legs straight down.
function sit(r: CatRig, k: number) {
  r.bend('Hips', -0.55 * k)
  r.shift('Hips', 0, -0.06 * k, -0.02 * k)
  for (const side of ['Left', 'Right']) {
    r.bend(side + 'FrontUpLeg', 0.55 * k)
    r.bend(side + 'HindUpLeg', -0.45 * k)
    r.bend(side + 'HindLeg', 1.1 * k)
    r.bend(side + 'HindHock', -0.9 * k)
  }
  r.bend('Tail', 0.35 * k)
}
// Lying down with the legs tucked under the body.
function lie(r: CatRig, k: number) {
  r.shift('Hips', 0, -0.1 * k, 0)
  for (const side of ['Left', 'Right']) {
    r.bend(side + 'FrontUpLeg', -0.9 * k)
    r.bend(side + 'FrontElbow', 1.5 * k)
    r.bend(side + 'HindUpLeg', -0.9 * k)
    r.bend(side + 'HindLeg', 1.7 * k)
  }
}

export const CAT_SPECS: Record<CatAct, Spec> = {
  meow: {
    duration: 2.2,
    clip: 'idle',
    face: true,
    pose(r, t, k) {
      const open = pulse(t, 0.4, 0.85) + pulse(t, 1.1, 1.6)
      r.bend('Neck', -0.3 * k)
      r.bend('Head', -0.2 * k - 0.1 * open)
      r.bend('Jaw', 0.5 * open)
      r.bend('LeftEar', 0.3 * open, 0, 0.2 * open)
      r.bend('RightEar', 0.3 * open, 0, -0.2 * open)
      r.bend('Tail', 1.3 * k)
    },
  },
  roll: {
    duration: 3,
    clip: 'idle',
    face: false,
    pose(r, t, k) {
      lie(r, k)
      return { roll: 2 * Math.PI * smooth((t - 0.6) / 1.7) }
    },
  },
  purr: {
    duration: 3.4,
    clip: 'idle',
    face: true,
    pose(r, t, k) {
      sit(r, k)
      r.bend('Chest', 0.02 * Math.sin(t * 55) * k)
      r.bend('Head', 0.2 * k, 0, 0.28 * Math.sin(t * 2.2) * k)
      r.bend('Tail', 0.6 * k, 0.35 * Math.sin(t * 1.6) * k, 0)
    },
  },
  paw: {
    duration: 3,
    clip: 'idle',
    face: true,
    pose(r, t, k) {
      sit(r, k)
      const up = window01(t, 0.6, 2.5)
      r.bend('RightFrontUpLeg', -1.75 * up + 0.12 * Math.sin(t * 7) * up)
      r.bend('RightFrontElbow', -0.35 * up)
      r.bend('Head', -0.25 * k, 0, 0.15 * up)
    },
  },
  arch: { duration: 2.4, clip: 'arch', face: true },
  chase: {
    duration: 3.2,
    clip: 'run',
    face: false,
    pose(r, t, k) {
      r.bend('Spine', 0, 0.35 * k, 0)
      r.bend('Chest', 0, 0.3 * k, 0)
      r.bend('Tail', 0.8 * k, 0.5 * k, 0)
      const turn = 2 * 2 * Math.PI * smooth(t / 3.2)
      return { spin: turn, around: [Math.sin(turn) * 0.14, Math.cos(turn) * 0.14 - 0.14] }
    },
  },
  stretch: {
    duration: 3,
    clip: 'idle',
    face: true,
    pose(r, t, k) {
      const yawn = pulse(t, 1.3, 2.3)
      // front low and paws far forward, rear up on straight hind legs
      r.bend('Hips', 0.3 * k)
      r.bend('Chest', 0.15 * k)
      for (const side of ['Left', 'Right']) {
        r.bend(side + 'FrontUpLeg', -1.2 * k)
        r.bend(side + 'FrontElbow', 0.15 * k)
        r.bend(side + 'HindUpLeg', -0.3 * k)
      }
      r.bend('Neck', -0.35 * k)
      r.bend('Head', -0.3 * yawn)
      r.bend('Jaw', 0.65 * yawn)
      r.bend('Tail', 1.5 * k)
    },
  },
  groom: {
    duration: 3.4,
    clip: 'idle',
    face: false,
    pose(r, t, k) {
      sit(r, k)
      const up = window01(t, 0.5, 2.9)
      const lick = (Math.sin(t * 9) + 1) / 2
      r.bend('LeftFrontUpLeg', -1.55 * up)
      r.bend('LeftFrontElbow', 2.0 * up)
      r.bend('Head', (0.35 + 0.1 * lick) * up, 0.25 * up, 0)
      r.bend('Jaw', 0.15 * lick * up)
    },
  },
}

/** Applies the offsets to a cloned cat model's bones. */
export function catRig(model: THREE.Object3D): CatRig {
  const bones = new Map<string, THREE.Object3D>()
  model.traverse((o) => bones.set(o.name, o))
  const e = new THREE.Euler()
  // what was applied this frame, to undo it in reverse order
  const bent: [THREE.Object3D, THREE.Quaternion][] = []
  const moved: [THREE.Object3D, number, number, number][] = []
  return {
    bend(name, x, y = 0, z = 0) {
      const b = bones.get(name)
      if (!b || !(x || y || z)) return
      const q = new THREE.Quaternion().setFromEuler(e.set(x, y, z))
      b.quaternion.multiply(q)
      bent.push([b, q])
    },
    shift(name, x, y, z) {
      const b = bones.get(name)
      if (!b) return
      b.position.x += x
      b.position.y += y
      b.position.z += z
      moved.push([b, x, y, z])
    },
    reset() {
      for (let i = bent.length - 1; i >= 0; i--) bent[i][0].quaternion.multiply(bent[i][1].invert())
      for (const [b, x, y, z] of moved) {
        b.position.x -= x
        b.position.y -= y
        b.position.z -= z
      }
      bent.length = moved.length = 0
    },
  }
}

/** Poses the cat `t` seconds into `act` (fading in and out at both ends). */
export function playCatAct(rig: CatRig, act: CatAct, t: number): CatMove {
  const spec = CAT_SPECS[act]
  const k = window01(t, 0, spec.duration)
  return spec.pose?.(rig, t, k) || {}
}
