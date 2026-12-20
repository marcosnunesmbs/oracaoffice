import { existsSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { fallback, type Palette, type Theme, type Tokens } from './palette.ts'
export { fallback }
export type { Palette, Theme, Tokens } from './palette.ts'

export function userData() {
  if (process.env.ORCA_USER_DATA) return process.env.ORCA_USER_DATA
  if (process.platform === 'win32')
    return path.join(process.env.APPDATA || '', 'orca')
  if (process.platform === 'darwin')
    return path.join(os.homedir(), 'Library/Application Support/orca')
  return path.join(
    process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'),
    'orca',
  )
}

// node:sqlite is still flagged experimental on Node 22; keep the log quiet.
const emit = process.emitWarning
process.emitWarning = ((warning: string | Error, ...rest: any[]) => {
  if (String(warning).includes('SQLite')) return
  return (emit as any).call(process, warning, ...rest)
}) as typeof process.emitWarning

async function readSettings(root: string): Promise<Record<string, any>> {
  const file = path.join(root, 'profiles/local-default/profile-state.db')
  if (!existsSync(file)) return {}
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const row = db
      .prepare(
        "select payload from profile_state_documents where domain = 'settings'",
      )
      .get() as { payload?: string } | undefined
    return row?.payload ? JSON.parse(row.payload) : {}
  } finally {
    db.close()
  }
}

// Resolves "plugin:<publisher>.<plugin>/<themeId>" to the installed theme file.
export function pluginPalette(root: string, ref: unknown): Palette | null {
  const match = typeof ref === 'string' && /^plugin:([^/]+)\/(.+)$/.exec(ref)
  if (!match) return null
  const plugin = path.join(root, 'plugins', match[1])
  const pointer = path.join(plugin, 'current')
  if (!existsSync(pointer)) return null
  const dir = statSync(pointer).isDirectory()
    ? pointer
    : path.join(plugin, readFileSync(pointer, 'utf8').trim())
  const manifest = JSON.parse(
    readFileSync(path.join(dir, 'orca-plugin.json'), 'utf8'),
  )
  const entry = manifest.contributes?.themes?.find(
    (t: { id: string }) => t.id === match[2],
  )
  if (!entry) return null
  const file = path.resolve(dir, entry.path)
  if (!file.startsWith(path.resolve(dir) + path.sep)) return null
  const theme = JSON.parse(readFileSync(file, 'utf8'))
  return {
    id: ref as string,
    base: theme.base === 'light' ? 'light' : 'dark',
    tokens: Object.fromEntries(
      Object.entries(theme.tokens || {}).filter(
        ([k, v]) => /^--[a-z-]+$/.test(k) && typeof v === 'string',
      ),
    ) as Tokens,
  }
}

export function resolveTheme(settings: Record<string, any>, root: string) {
  const mode: Theme['mode'] = ['dark', 'light'].includes(settings.theme)
    ? settings.theme
    : 'system'
  const pick = (kind: 'dark' | 'light') => {
    for (const ref of [
      settings[kind === 'dark' ? 'pluginAppThemeDark' : 'pluginAppThemeLight'],
      settings.pluginAppTheme,
    ]) {
      try {
        const p = pluginPalette(root, ref)
        if (p && p.base === kind) return p
      } catch {}
    }
    return fallback[kind]
  }
  return { mode, dark: pick('dark'), light: pick('light') } satisfies Theme
}

/** Orca's interface language setting (e.g. "system", "pt-BR", "en"), or undefined when absent. */
export function uiLanguageOf(settings: Record<string, any>): string | undefined {
  return typeof settings.uiLanguage === 'string' && settings.uiLanguage ? settings.uiLanguage : undefined
}

// One read-only look at Orca's settings gives both the theme and the interface language.
let cache: { at: number; theme: Theme; uiLanguage?: string } | null = null
export async function currentOrca(): Promise<{ theme: Theme; uiLanguage?: string }> {
  if (cache && Date.now() - cache.at < 3000) return cache
  const root = userData()
  let theme = fallback
  let uiLanguage: string | undefined
  try {
    const settings = await readSettings(root)
    uiLanguage = uiLanguageOf(settings)
    theme = resolveTheme(settings, root)
  } catch {}
  cache = { at: Date.now(), theme, uiLanguage }
  return cache
}
export async function currentTheme(): Promise<Theme> {
  return (await currentOrca()).theme
}
