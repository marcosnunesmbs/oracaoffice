import { useEffect, useState } from 'react'
import type { Packet } from '../server/feed'
import type { Inventory } from '../server/orca'
import { readNotice, receivePreferences, usePreferences } from './preferences'
import type { Notices } from '../server/preferences'
export { allocate, pruneNotices, type Seats, type Notices } from '../server/preferences'
export { save, saved } from './preferences'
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
const noNotices: Notices = {}
export function useOffice() {
  const [snap, setSnap] = useState(initial),
    [online, setOnline] = useState(false)
  const { notices = noNotices } = usePreferences()
  useEffect(() => {
    let state = initial,
      connection: EventSource
    const connect = () => {
      connection = new EventSource('/api/events')
      connection.addEventListener('preferences', (e) => receivePreferences(JSON.parse(e.data)))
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
    read: readNotice,
  }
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
