// The third-person crosshair: while the mouse is captured (pointer lock) the
// scene's ray leaves the middle of the view, and what it points at is shown
// under a dot in the centre of the stage. Pure helpers plus a tiny store, so
// the choice of coordinates can be tested in Node.
import { useSyncExternalStore } from 'react'

/** Where the scene's pointer ray comes from, in normalized device coordinates:
 * the pointer itself, or the centre of the view while the mouse is captured. */
export function pointerNdc(
  offsetX: number,
  offsetY: number,
  width: number,
  height: number,
  locked: boolean,
): [number, number] {
  if (locked) return [0, 0]
  return [(offsetX / width) * 2 - 1, -(offsetY / height) * 2 + 1]
}

export type View = { yaw: number; pitch: number }
/** Angle (radians) between two gaze directions. */
export function turnedBy(a: View, b: View) {
  const dir = (v: View): [number, number, number] => [
    Math.sin(v.yaw) * Math.cos(v.pitch),
    Math.sin(v.pitch),
    Math.cos(v.yaw) * Math.cos(v.pitch),
  ]
  const [x0, y0, z0] = dir(a),
    [x1, y1, z1] = dir(b)
  return Math.acos(Math.max(-1, Math.min(1, x0 * x1 + y0 * y1 + z0 * z1)))
}
/** With the mouse captured a click only counts if the view turned less than this
 * since the button went down (the pointer itself never moves). */
export const TAP_TURN = (2 * Math.PI) / 180

/** What is in the crosshair: an agent, a terminal, a room, a seat to sit on or a cat. */
export type Aim = { kind: 'agent' | 'screen' | 'room' | 'seat' | 'cat'; label: string } | null

let current: Aim = null
const listeners = new Set<() => void>()
export const aim = {
  get: () => current,
  set(next: Aim) {
    if (current === next || (current && next && current.kind === next.kind && current.label === next.label)) return
    current = next
    for (const l of listeners) l()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

/** Pointer-lock state shared by the scene and the page. */
export const lock = {
  /** Gaze when the button went down and now, to tell a click from a look. */
  down: { yaw: 0, pitch: 0 } as View,
  now: { yaw: 0, pitch: 0 } as View,
  /** When the capture last ended (ms, performance.now()). */
  releasedAt: -Infinity,
  /** When it last started, for the "Esc releases the mouse" hint. */
  since: -Infinity,
}
const lockListeners = new Set<() => void>()
const isLocked = () => typeof document !== 'undefined' && !!document.pointerLockElement
if (typeof document !== 'undefined')
  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) lock.since = performance.now()
    else lock.releasedAt = performance.now()
    for (const l of lockListeners) l()
  })
/** True while the mouse is captured (React). */
export function useLocked() {
  return useSyncExternalStore(
    (l) => {
      lockListeners.add(l)
      return () => void lockListeners.delete(l)
    },
    isLocked,
    () => false,
  )
}
export function useAim() {
  return useSyncExternalStore(aim.subscribe, aim.get, () => null)
}

/** Whether the user sits on a seat in third person (for the "F stands up" hint). */
let sitting = false
const seatListeners = new Set<() => void>()
export const seated = {
  get: () => sitting,
  set(next: boolean) {
    if (next === sitting) return
    sitting = next
    for (const l of seatListeners) l()
  },
}
export function useSeated() {
  return useSyncExternalStore(
    (l) => {
      seatListeners.add(l)
      return () => void seatListeners.delete(l)
    },
    seated.get,
    () => false,
  )
}

/** The Esc that released the mouse belongs to the capture: page handlers that
 * close things on Esc skip it (the browser may or may not deliver it). */
export function escReleasesLock(now = performance.now(), locked = isLocked(), releasedAt = lock.releasedAt) {
  return locked || now - releasedAt < 300
}
