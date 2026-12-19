import { useCallback, useEffect, useState } from 'react'
import { fallback, type Theme, type Tokens } from '../server/palette'
import { matchLanguage, type Lang, type LanguageState } from '../server/language'

export type Look = { dark: boolean; tokens: Tokens }
export type OrcaLook = {
  look: Look
  language: LanguageState
  /** Applies a `POST /api/settings` answer right away, without waiting for the next poll. */
  applyLanguage: (next: LanguageState) => void
}

const sameLanguage = (a: LanguageState, b: LanguageState) =>
  a.effective === b.effective && a.choice === b.choice && a.orca === b.orca

const validLanguage = (v: unknown): v is LanguageState =>
  !!v &&
  typeof v === 'object' &&
  matchLanguage((v as LanguageState).effective) !== null &&
  typeof (v as LanguageState).choice === 'string'

/** Before the first read: what the sign-in check said, else the browser's language, else English. */
const firstLanguage = (initial?: Lang): LanguageState => {
  const lang = initial ?? matchLanguage(navigator.language) ?? 'en'
  return { effective: lang, choice: 'auto', orca: lang }
}

/** Tells the service worker the office language, for its offline notice. */
function tellWorker(lang: Lang) {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'language', language: lang })
  } catch {}
}

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

// Mirrors the theme Orca is showing: explicit dark/light, or the system
// preference when Orca follows the system. Polls so Orca changes show up live.
// The same read carries the office language (shared by every client).
export function useOrcaTheme(initial?: Lang): OrcaLook {
  const [theme, setTheme] = useState<Theme>(fallback)
  const [language, setLanguage] = useState<LanguageState>(() => firstLanguage(initial))
  const applyLanguage = useCallback((next: LanguageState) => {
    if (validLanguage(next)) setLanguage((old) => (sameLanguage(old, next) ? old : next))
  }, [])
  const [systemDark, setSystemDark] = useState(() => media().matches)
  useEffect(() => {
    let alive = true
    const load = () =>
      fetch('/api/theme')
        .then((r) => (r.ok ? r.json() : null))
        .then((t) => {
          if (!alive || !t) return
          const { language: lang, ...rest } = t
          if (rest.dark && rest.light)
            setTheme((old) =>
              JSON.stringify(old) === JSON.stringify(rest) ? old : rest,
            )
          applyLanguage(lang)
        })
        .catch(() => {})
    void load()
    const timer = setInterval(load, 5000)
    const query = media()
    const change = () => setSystemDark(query.matches)
    query.addEventListener('change', change)
    window.addEventListener('focus', load)
    return () => {
      alive = false
      clearInterval(timer)
      query.removeEventListener('change', change)
      window.removeEventListener('focus', load)
    }
  }, [applyLanguage])
  useEffect(() => {
    document.documentElement.lang = language.effective
    tellWorker(language.effective)
    const sw = navigator.serviceWorker
    const again = () => tellWorker(language.effective)
    sw?.addEventListener('controllerchange', again)
    return () => sw?.removeEventListener('controllerchange', again)
  }, [language.effective])
  const dark = theme.mode === 'system' ? systemDark : theme.mode === 'dark'
  const palette = dark ? theme.dark : theme.light
  useEffect(() => {
    const root = document.documentElement
    for (const [k, v] of Object.entries({
      ...fallback[dark ? 'dark' : 'light'].tokens,
      ...palette.tokens,
    }))
      root.style.setProperty(k, v)
    root.dataset.scheme = dark ? 'dark' : 'light'
    root.style.colorScheme = dark ? 'dark' : 'light'
  }, [palette, dark])
  return {
    look: { dark, tokens: { ...fallback[dark ? 'dark' : 'light'].tokens, ...palette.tokens } },
    language,
    applyLanguage,
  }
}
