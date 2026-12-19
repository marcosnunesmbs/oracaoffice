import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { isChoice, type LanguageChoice } from './language.ts'
import { DEFAULT_AVATAR, normalizeAvatar, type Avatar } from './avatar.ts'
import type { Inventory } from './orca.ts'
import type { Packet } from './feed.ts'
import { allocate, applyChange, parsePreferences, pruneNotices, validId, type PreferencesPatch, type PreferenceSnapshot } from './preferences.ts'

export type OfficeSettings = { language: LanguageChoice; avatar: Avatar; preferences: PreferencesPatch }
export const DEFAULT_SETTINGS: OfficeSettings = { language: 'auto', avatar: DEFAULT_AVATAR, preferences: {} }

// The office's own data folder: a sibling of Orca's, never inside it.
export function officeData() {
  if (process.env.ORCA_OFFICE_DATA) return process.env.ORCA_OFFICE_DATA
  if (process.platform === 'win32')
    return path.join(process.env.APPDATA || os.homedir(), 'orca-office')
  if (process.platform === 'darwin')
    return path.join(os.homedir(), 'Library/Application Support/orca-office')
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'orca-office')
}

/** Settings kept in `<data>/settings.json`. Missing or invalid file = defaults; created on first save. */
export class SettingsStore {
  readonly file: string
  private value: OfficeSettings
  constructor(dir = officeData()) {
    this.file = path.join(dir, 'settings.json')
    this.value = this.load()
  }
  private load(): OfficeSettings {
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8'))
      return {
        language: isChoice(raw?.language) ? raw.language : DEFAULT_SETTINGS.language,
        // lenient: migrate old looks and recover invalid fields individually
        avatar: normalizeAvatar(raw?.avatar, true)!,
        preferences: parsePreferences(raw?.preferences, true) ?? {},
      }
    } catch {
      return structuredClone(DEFAULT_SETTINGS)
    }
  }
  get(): OfficeSettings {
    return structuredClone(this.value)
  }
  /** Saves a new language choice; returns false (and changes nothing) for an invalid value. */
  setLanguage(language: unknown): boolean {
    if (!isChoice(language)) return false
    this.save({ ...this.value, language })
    return true
  }
  /** Saves the user's character; returns the normalized look, or null (and changes nothing) when invalid. */
  setAvatar(avatar: unknown): Avatar | null {
    const next = normalizeAvatar(avatar)
    if (!next) return null
    this.save({ ...this.value, avatar: next })
    return structuredClone(next)
  }
  // The response to a write and a newer event can arrive in either order.
  private revision = Date.now()
  private listeners = new Set<(snapshot: PreferenceSnapshot) => void>()

  snapshot(): PreferenceSnapshot {
    return { revision: this.revision, preferences: structuredClone(this.value.preferences) }
  }

  subscribe(fn: (snapshot: PreferenceSnapshot) => void) {
    this.listeners.add(fn)
    fn(this.snapshot())
    return () => this.listeners.delete(fn)
  }

  private commit(next: PreferencesPatch) {
    const previous = this.value.preferences
    if (next === previous || JSON.stringify(previous) === JSON.stringify(next)) return
    this.save({ ...this.value, preferences: next })
    this.revision = Math.max(this.revision + 1, Date.now())
    const snapshot = this.snapshot()
    for (const fn of this.listeners) fn(snapshot)
  }

  updatePreferences(body: unknown): boolean {
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 1) return false
    const current = this.value.preferences
    if ('import' in body) {
      const incoming = parsePreferences(body.import, true)
      if (!incoming) return false
      this.commit({ ...current, ...Object.fromEntries(
        Object.entries(incoming).filter(([key]) => !Object.hasOwn(current, key)),
      ) })
    } else if ('patch' in body) {
      const patch = parsePreferences(body.patch)
      if (!patch) return false
      this.commit(applyChange(current, { patch }))
    } else if ('read' in body) {
      const read = body.read
      if (!read || typeof read !== 'object' || !('id' in read) || !validId(read.id) ||
          !('time' in read) || typeof read.time !== 'number' || !Number.isSafeInteger(read.time)) return false
      this.commit(applyChange(current, { read: { id: read.id, time: read.time } }))
    } else return false
    return true
  }

  // Exactly once per successful poll, before the packet goes to any browser.
  // Never let an empty startup snapshot or a failed poll clear existing notices.
  observe(packet: Packet, inventory: Inventory) {
    if (!packet.at || packet.error) return
    const current = this.value.preferences
    const previous = current.notices ?? {}
    const notices = pruneNotices(previous, { ...packet, base: true }, inventory, packet.at)
    const seats = allocate(current.seats ?? {}, inventory.people)
    const seatsChanged = !inventory.partial && JSON.stringify(seats) !== JSON.stringify(current.seats ?? {})
    if (notices === previous && !seatsChanged) return
    this.commit({
      ...current,
      ...(notices !== previous ? { notices } : {}),
      ...(seatsChanged ? { seats } : {}),
    })
  }

  private save(next: OfficeSettings) {
    mkdirSync(path.dirname(this.file), { recursive: true })
    const tmp = this.file + '.' + process.pid + '.tmp'
    writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n')
    renameSync(tmp, this.file)
    this.value = next
  }
}
