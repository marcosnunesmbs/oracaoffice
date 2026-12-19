import { useEffect, useState } from 'react'
import type { Packet } from '../server/feed'
import type { Inventory, Person } from '../server/orca'
// Agent state names live in the catalogs: see stateLabel() in ./i18n.
export const initial: Packet = {
  revision: 0,
  at: 0,
  ms: 0,
  error: '',
  base: true,
  removed: {},
  notes: [],
  partial: false,
  people: [],
  projects: [],
  screens: [],
}
export function applyPacket(old: Packet, p: Packet): Packet {
  if (p.base) return p
  const next = { ...p }
  for (const k of ['projects', 'people', 'screens'] as (keyof Omit<
    Inventory,
    'partial'
  >)[]) {
    const rows = new Map<string, { id: string }>(old[k].map((v) => [v.id, v]))
    p.removed[k]?.forEach((id) => rows.delete(id))
    p[k].forEach((v) => rows.set(v.id, v))
    Object.assign(next, { [k]: Array.from(rows.values()) })
  }
  return next
}
// Filters out projects hidden by the user (along with their agents and screens)
// so the 3D scene and HUD rebuild without those rooms or avatars.
export function visibleSnapshot(
  snap: Packet,
  hidden: Record<string, boolean>,
): Packet {
  const projects = snap.projects.filter((p) => !hidden[p.id])
  if (projects.length === snap.projects.length) return snap
  const shown = new Set(projects.map((p) => p.id))
  return {
    ...snap,
    projects,
    people: snap.people.filter((p) => shown.has(p.project)),
    screens: snap.screens.filter((t) => shown.has(t.project)),
  }
}
// Unread turn completions, keyed by agent id. Kept until the user selects the agent.
export type Notices = Record<string, { text: string; time: number }>
// Applies a packet's turn notes and drops highlights that no longer apply: the agent
// resumed work, or a full (non-partial) base no longer lists it. Returns `old` when
// nothing changed so callers can skip re-renders and storage writes.
export function pruneNotices(old: Notices, p: Packet, snap: Packet, now = Date.now()): Notices {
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
export function useOffice() {
  const [snap, setSnap] = useState(initial),
    [online, setOnline] = useState(false)
  const [notices, setNotices] = useState<Notices>(() => saved('notices', {}))
  useEffect(() => save('notices', notices), [notices])
  useEffect(() => {
    let state = initial,
      connection: EventSource
    const connect = () => {
      connection = new EventSource('/api/events')
      connection.onmessage = (e) => {
        const p: Packet = JSON.parse(e.data)
        if (!p.base && p.revision !== state.revision + 1) {
          connection.close()
          connect()
          return
        }
        state = applyPacket(state, p)
        setSnap(state)
        setOnline(true)
        const snap = state
        setNotices((old) => pruneNotices(old, p, snap))
      }
      connection.onerror = () => setOnline(false)
    }
    connect()
    return () => connection.close()
  }, [])
  return {
    snap,
    online,
    notices,
    read: (id: string) =>
      setNotices((old) => {
        const next = { ...old }
        delete next[id]
        return next
      }),
  }
}
export function saved<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem('orca-office:' + key) || 'null') ??
      fallback
    )
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('orca-office:' + key, JSON.stringify(value))
  } catch {}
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
export type Selection = {
  type: 'project' | 'agent' | 'screen' | 'island'
  id: string
} | null
export type StationWidth = 'S' | 'M' | 'L'
export const STATION_WIDTHS: Record<StationWidth, number> = {
  S: 400,
  M: 560,
  L: 740,
}
const STATION_WIDTH_ORDER: StationWidth[] = ['S', 'M', 'L']
export function parseStationWidth(value: unknown): StationWidth {
  return value === 'M' || value === 'L' ? value : 'S'
}
export function nextStationWidth(current: StationWidth): StationWidth {
  const index = STATION_WIDTH_ORDER.indexOf(current)
  return STATION_WIDTH_ORDER[(index + 1) % STATION_WIDTH_ORDER.length]
}
