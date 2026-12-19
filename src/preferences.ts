import { useSyncExternalStore } from 'react'
import {
  applyChange,
  parsePreferences,
  preferenceKeys,
  type Change,
  type Editable,
  type Preferences,
  type PreferencesPatch,
  type PreferenceSnapshot,
} from '../server/preferences'

let current: PreferencesPatch = {}
let latest: PreferenceSnapshot = { revision: 0, preferences: {} }
let pending: Change[] = []
let sending = false
let retry: ReturnType<typeof setTimeout> | undefined
let failed = false
let session = 0
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const emit = () => listeners.forEach(fn => fn())

export function usePreferences() {
  return useSyncExternalStore(subscribe, () => current)
}
export function useSaveError() {
  return useSyncExternalStore(subscribe, () => failed)
}
export function saved<T>(key: keyof Preferences, fallback: T): T {
  // The camera mutates its pose while walking. Keep the server snapshot immutable.
  return structuredClone((current[key] as T | undefined) ?? fallback)
}

async function request(body?: Change | { import: PreferencesPatch }) {
  const res = await fetch('/api/preferences', body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: !('import' in body),
  } : {})
  if (res.status === 401) window.dispatchEvent(new Event('orca-office:unauthorized'))
  if (!res.ok) throw Error('preferences:' + res.status)
  return await res.json() as PreferenceSnapshot
}

// This is the only read from the previous browser-local store. The server
// atomically fills missing keys, including when two browsers migrate at once.
export async function loadPreferences() {
  const id = ++session
  let snapshot = await request()
  if (session !== id) return
  const legacy: PreferencesPatch = {}
  for (const key of preferenceKeys) {
    if (Object.hasOwn(snapshot.preferences, key)) continue
    try {
      const value = localStorage.getItem('orca-office:' + key)
      if (value !== null) Object.assign(legacy, { [key]: JSON.parse(value) })
    } catch { /* private browsing or a malformed old entry */ }
  }
  const valid = parsePreferences(legacy, true)!
  if (Object.keys(valid).length) snapshot = await request({ import: valid })
  if (session !== id) return
  latest = snapshot
  current = snapshot.preferences
  failed = false
  emit()
}

export function clearPreferences() {
  session++
  clearTimeout(retry)
  retry = undefined
  pending = []
  sending = false
  current = {}
  latest = { revision: 0, preferences: {} }
}

// SSE may arrive before the POST response. Reapply local changes that are
// still in flight so the controls don't snap back during rapid toggles.
export function receivePreferences(snapshot: PreferenceSnapshot) {
  if (snapshot.revision >= latest.revision) latest = snapshot
  const next = pending.reduce(applyChange, latest.preferences)
  const changed = preferenceKeys.filter(key => JSON.stringify(next[key]) !== JSON.stringify(current[key]))
  if (!changed.length) return
  current = { ...current }
  for (const key of changed) Object.assign(current, { [key]: next[key] })
  emit()
}

async function flush() {
  if (sending || !pending.length || retry) return
  const id = session
  sending = true
  try {
    const result = await request(pending[0])
    if (session !== id) return
    pending.shift()
    receivePreferences(result)
    if (failed) {
      failed = false
      emit()
    }
  } catch {
    if (session !== id) return
    failed = true
    emit()
    retry = setTimeout(() => {
      retry = undefined
      void flush()
    }, 3000)
  } finally {
    if (session === id) {
      sending = false
      void flush()
    }
  }
}

function enqueue(change: Change) {
  current = applyChange(current, change)
  const last = pending.at(-1)
  // Coalesce changes that haven't left the page yet, e.g. camera + view.
  if (pending.length > Number(sending) && last && 'patch' in last && 'patch' in change) {
    last.patch = applyChange(last.patch, change)
  } else pending.push(change)
  emit()
  queueMicrotask(flush)
}

export function save<K extends Editable>(key: K, value: Preferences[K]) {
  if (JSON.stringify(current[key]) === JSON.stringify(value)) return
  enqueue({ patch: { [key]: structuredClone(value) } })
}

export function readNotice(id: string) {
  const notice = current.notices?.[id]
  if (notice) enqueue({ read: { id, time: notice.time } })
}
