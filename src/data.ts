import { useEffect, useState } from 'react'
import type { Packet } from '../server/feed'
import type { Inventory, Person } from '../server/orca'
export const labels: Record<string, string> = {
  working: 'Trabalhando',
  idle: 'Disponível',
  done: 'Disponível',
  sleeping: 'Em repouso',
  attention: 'Aguardando você',
  unknown: 'Sem confirmação',
}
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
export function useOffice() {
  const [snap, setSnap] = useState(initial),
    [online, setOnline] = useState(false)
  const [notices, setNotices] = useState<
    Record<string, { text: string; time: number }>
  >({})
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
        if (p.notes.length)
          setNotices((old) => ({
            ...old,
            ...Object.fromEntries(
              p.notes.map((n) => [n.id, { text: n.text, time: Date.now() }]),
            ),
          }))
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
