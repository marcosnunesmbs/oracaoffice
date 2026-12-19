// Camera driving from the on-screen pad and the keyboard. The UI only presses
// and releases axes; the scene's Camera reads them every frame, so holding a
// button or a key moves the camera smoothly.
import { useEffect, useState } from 'react'
import { save, saved } from './data'

export type Axis = 'x' | 'z' | 'turn' | 'zoom'
/** orbit: the camera flies above the floor; person: the user stands inside it (third person). */
export type View = 'orbit' | 'person'
type Press = { axis: Axis; value: number; since: number }

const MIN_HOLD = 200 // ms: a quick tap still moves a visible step
const pressed = new Map<string, Press>()

export const drive = {
  /** Set by the Camera: frames the current selection again. */
  reframe: null as null | (() => void),
  /** Set by the Camera in third person: F sits on the seat in sight, or stands up. */
  seat: null as null | (() => void),
  /** Set by the UI: briefly darkens the stage while the user is teleported. */
  flash: null as null | (() => void),
  press(id: string, axis: Axis, value: number) {
    const old = pressed.get(id)
    if (old?.axis === axis && old.value === value) return
    pressed.set(id, { axis, value, since: performance.now() })
  },
  release(id: string) {
    const p = pressed.get(id)
    if (!p) return
    const left = MIN_HOLD - (performance.now() - p.since)
    if (left <= 0) pressed.delete(id)
    else setTimeout(() => pressed.get(id) === p && pressed.delete(id), left)
  },
  clear() {
    pressed.clear()
  },
  /** x: right, z: forward, turn: left, zoom: in — each in [-1, 1]. */
  axes() {
    const a = { x: 0, z: 0, turn: 0, zoom: 0 }
    for (const p of pressed.values()) a[p.axis] += p.value
    for (const k of Object.keys(a) as Axis[]) a[k] = Math.max(-1, Math.min(1, a[k]))
    return a
  },
}

/** The current view, persisted so a reload reopens it. */
export function useView() {
  const [view, setView] = useState<View>(() => (saved<string>('view', 'orbit') === 'person' ? 'person' : 'orbit'))
  const change = (next: View) => {
    drive.clear()
    save('view', next)
    setView(next)
  }
  return [view, change] as const
}
const MOVE: Record<string, [Axis, number]> = {
  ArrowUp: ['z', 1],
  KeyW: ['z', 1],
  ArrowDown: ['z', -1],
  KeyS: ['z', -1],
  ArrowLeft: ['x', -1],
  KeyA: ['x', -1],
  ArrowRight: ['x', 1],
  KeyD: ['x', 1],
  KeyQ: ['turn', 1],
  KeyE: ['turn', -1],
  Equal: ['zoom', 1],
  NumpadAdd: ['zoom', 1],
  PageUp: ['zoom', 1],
  Minus: ['zoom', -1],
  NumpadSubtract: ['zoom', -1],
  PageDown: ['zoom', -1],
}
// With Shift the arrows turn (←/→) and zoom (↑/↓) instead of moving.
const SHIFTED: Record<string, [Axis, number]> = {
  ArrowLeft: ['turn', 1],
  ArrowRight: ['turn', -1],
  ArrowUp: ['zoom', 1],
  ArrowDown: ['zoom', -1],
}

function typing(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el?.closest) return false
  return (
    el.isContentEditable ||
    !!el.closest('input, textarea, select, .station, .sidebar, [role="dialog"], [role="menu"]')
  )
}

/** Arrow keys / WASD move the camera; Q/E or Shift+←/→ turn; +/−, PageUp/Down or Shift+↑/↓ zoom; Home reframes; F sits or stands (third person). */
export function useDriveKeys() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return
      if (e.code === 'Home') {
        e.preventDefault()
        drive.reframe?.()
        return
      }
      if (e.code === 'KeyF' && !e.shiftKey) {
        if (!drive.seat) return
        e.preventDefault()
        if (!e.repeat) drive.seat()
        return
      }
      const map = (e.shiftKey && SHIFTED[e.code]) || MOVE[e.code]
      if (!map) return
      e.preventDefault()
      drive.press('key:' + e.code, ...map)
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        for (const code of Object.keys(SHIFTED)) drive.release('key:' + code)
        return
      }
      drive.release('key:' + e.code)
    }
    const stop = () => drive.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', stop)
    }
  }, [])
}
