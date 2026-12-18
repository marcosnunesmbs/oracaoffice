import { useEffect, useState } from 'react'
import { fallback, type Theme, type Tokens } from '../server/palette'

export type Look = { dark: boolean; tokens: Tokens }

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

// Mirrors the theme Orca is showing: explicit dark/light, or the system
// preference when Orca follows the system. Polls so Orca changes show up live.
export function useOrcaTheme(): Look {
  const [theme, setTheme] = useState<Theme>(fallback)
  const [systemDark, setSystemDark] = useState(() => media().matches)
  useEffect(() => {
    let alive = true
    const load = () =>
      fetch('/api/theme')
        .then((r) => (r.ok ? r.json() : null))
        .then((t) => {
          if (alive && t?.dark && t?.light)
            setTheme((old) =>
              JSON.stringify(old) === JSON.stringify(t) ? old : t,
            )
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
  }, [])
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
  return { dark, tokens: { ...fallback[dark ? 'dark' : 'light'].tokens, ...palette.tokens } }
}
