import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { isChoice, type LanguageChoice } from './language.ts'

export type OfficeSettings = { language: LanguageChoice }
export const DEFAULT_SETTINGS: OfficeSettings = { language: 'auto' }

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
      return { language: isChoice(raw?.language) ? raw.language : DEFAULT_SETTINGS.language }
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  }
  get(): OfficeSettings {
    return { ...this.value }
  }
  /** Saves a new language choice; returns false (and changes nothing) for an invalid value. */
  setLanguage(language: unknown): boolean {
    if (!isChoice(language)) return false
    const next = { ...this.value, language }
    mkdirSync(path.dirname(this.file), { recursive: true })
    const tmp = this.file + '.' + process.pid + '.tmp'
    writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n')
    renameSync(tmp, this.file)
    this.value = next
    return true
  }
}
