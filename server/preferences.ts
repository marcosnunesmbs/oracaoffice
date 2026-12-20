import type { Packet } from './feed.ts'
import type { Inventory, Person } from './orca.ts'

// Unread turn completions, keyed by agent id. Kept until the user selects the agent.
export type Notices = Record<string, { text: string; time: number }>
// Applies a packet's turn notes and drops highlights that no longer apply: the agent
// resumed work, or a full (non-partial) base no longer lists it. Returns `old` when
// nothing changed so callers can skip re-renders and storage writes.
export function pruneNotices(old: Notices, p: Packet, snap: Inventory, now = Date.now()): Notices {
  let next = old
  const edit = () => (next === old ? (next = { ...old }) : next)
  for (const n of p.notes) edit()[n.id] = { text: n.text, time: now }
  const people = new Map(snap.people.map((x) => [x.id, x]))
  for (const id of Object.keys(next)) {
    const person = people.get(id)
    if (
      person?.state === 'working' ||
      (!person && (p.base ? !p.partial : p.removed.people?.includes(id)))
    )
      delete edit()[id]
  }
  return next
}
export type Seats = Record<string, Record<string, number>>
export function allocate(previous: Seats, people: Person[]): Seats {
  const result: Seats = {}
  for (const p of people) {
    const room = (result[p.project] ||= {})
    const existing = previous[p.project]?.[p.id]
    if (Number.isInteger(existing) && existing >= 0) room[p.id] = existing
  }
  for (const p of people) {
    const room = result[p.project]
    if (p.id in room) continue
    const used = new Set(Object.values(room))
    let i = 0
    while (used.has(i)) i++
    room[p.id] = i
  }
  return result
}

type Point = [number, number, number]
export type Preferences = {
  hidden: Record<string, boolean>
  expanded: Record<string, boolean>
  sidebar: boolean
  'station-width': 'S' | 'M' | 'L'
  'show-city': boolean
  'city-time-mode': 'clock' | 'day' | 'night'
  view: 'person' | 'orbit'
  // zoom: how far the third-person camera trails the character, in metres
  person: { x: number; z: number; yaw: number; pitch: number; seat?: string; zoom?: number }
  camera2: { eye: Point; at: Point }
  seats: Seats
  notices: Notices
}
export type PreferencesPatch = Partial<Preferences>
export type PreferenceSnapshot = { revision: number; preferences: PreferencesPatch }
export type Editable = Exclude<keyof Preferences, 'seats' | 'notices'>
export type Change = { patch: Partial<Pick<Preferences, Editable>> } | { read: { id: string; time: number } }

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export const validId = (s: unknown): s is string =>
  typeof s === 'string' && s.length > 0 && s.length <= 1024 && !Object.hasOwn(Object.prototype, s)
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 100000
const point = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(number)
const flag = (v: unknown) => typeof v === 'boolean'
const mapOf = (check: (v: unknown) => boolean) => (v: unknown) =>
  object(v) && Object.entries(v).every(([id, value]) => validId(id) && check(value))

const checks: Record<keyof Preferences, (v: unknown) => boolean> = {
  hidden: mapOf(flag),
  expanded: mapOf(flag),
  sidebar: flag,
  'show-city': flag,
  'city-time-mode': v => v === 'clock' || v === 'day' || v === 'night',
  'station-width': v => v === 'S' || v === 'M' || v === 'L',
  view: v => v === 'person' || v === 'orbit',
  camera2: v => object(v) && Object.keys(v).length === 2 && point(v.eye) && point(v.at),
  person: v => object(v) && Object.keys(v).every(k => ['x', 'z', 'yaw', 'pitch', 'seat', 'zoom'].includes(k)) &&
    [v.x, v.z, v.yaw, v.pitch].every(number) && (v.seat === undefined || validId(v.seat)) &&
    (v.zoom === undefined || (number(v.zoom) && (v.zoom as number) > 0 && (v.zoom as number) <= 20)),
  notices: mapOf(v => object(v) && Object.keys(v).length === 2 && Number.isSafeInteger(v.time) &&
    typeof v.text === 'string' && v.text.length <= 500),
  seats: mapOf(v => {
    if (!mapOf(n => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 4096)(v)) return false
    const slots = Object.values(v as Record<string, number>)
    return new Set(slots).size === slots.length
  }),
}
export const preferenceKeys = Object.keys(checks) as (keyof Preferences)[]

// Old browsers and existing files can contain obsolete fields. A normal write,
// however, must be wholly valid and cannot replace the server's live inventory.
export function parsePreferences(raw: unknown, importing = false): PreferencesPatch | null {
  if (!object(raw)) return null
  const out: PreferencesPatch = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!Object.hasOwn(checks, key) || !checks[key as keyof Preferences](value) ||
        (!importing && (key === 'notices' || key === 'seats'))) {
      if (!importing) return null
      continue
    }
    Object.assign(out, { [key]: value })
  }
  return out
}

// A browser edits a single project's flags without replacing another browser's edits.
export function applyChange(previous: PreferencesPatch, change: Change): PreferencesPatch {
  if ('read' in change) {
    const { id, time } = change.read
    if (previous.notices?.[id]?.time !== time) return previous
    const notices = { ...previous.notices }
    delete notices[id]
    return { ...previous, notices }
  }
  const next = { ...previous, ...change.patch }
  for (const key of ['hidden', 'expanded'] as const) {
    if (change.patch[key]) next[key] = { ...previous[key], ...change.patch[key] }
  }
  return next
}
