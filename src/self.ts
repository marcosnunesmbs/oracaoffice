// The user's own character, as saved on the server (GET/POST /api/avatar).
// One shared copy for the whole page: the builder panel and the scene read the
// same value, fetched on load and again whenever the window regains focus, so
// a look saved on another tab or device shows up without reloading.
import { useEffect, useSyncExternalStore } from 'react'
import { DEFAULT_AVATAR, normalizeAvatar, type Avatar } from '../server/avatar'

let current: Avatar = DEFAULT_AVATAR
let loaded = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}

async function request(init?: RequestInit): Promise<Avatar> {
  const response = await fetch('/api/avatar', init)
  if (response.status === 401) {
    window.dispatchEvent(new Event('orca-office:unauthorized'))
    throw Error('session_expired')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.avatar) throw Error(data.error || 'unreachable')
  return normalizeAvatar(data.avatar, true)!
}
function accept(next: Avatar) {
  current = next
  loaded = true
  emit()
}
let inflight: Promise<void> | null = null
/** Reads the saved look again (one request at a time). Failures keep the last known look. */
export function refreshAvatar() {
  return (inflight ??= request()
    .then(accept, () => undefined)
    .finally(() => (inflight = null)))
}
/** Saves a new look; resolves to the stored (normalized) look, or rejects with an error code. */
export async function saveAvatar(next: Avatar) {
  const stored = await request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ avatar: next }),
  })
  accept(stored)
  return stored
}

export function useAvatar() {
  const avatar = useSyncExternalStore(subscribe, () => current)
  useEffect(() => {
    if (!loaded) void refreshAvatar()
    const again = () => {
      if (document.visibilityState === 'visible') void refreshAvatar()
    }
    window.addEventListener('focus', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.removeEventListener('focus', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [])
  return { avatar, loaded, save: saveAvatar }
}
