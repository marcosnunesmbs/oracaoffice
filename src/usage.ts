// Provider usage limits shown as HUD chips: polling /api/usage plus the pure
// helpers that turn a provider's windows into labels, severity and reset text.
import { useEffect, useState } from 'react'
import type { ProviderUsage, Usage, UsageWindow } from '../server/usage'
import { locale, translate, type Lang } from './i18n'

export type { ProviderUsage, Usage, UsageWindow }

/** Reads /api/usage every minute and when the window regains focus. */
export function useUsage() {
  const [usage, setUsage] = useState<Usage | null>(null)
  useEffect(() => {
    let live = true
    const load = () =>
      fetch('/api/usage')
        .then((r) => (r.ok ? r.json() : null))
        .then((u: Usage | null) => live && u && setUsage(u))
        .catch(() => {})
    load()
    const timer = setInterval(load, 60_000)
    window.addEventListener('focus', load)
    return () => {
      live = false
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [])
  return usage
}

export const percent = (n: number, lang: Lang = 'pt-BR') =>
  (Number.isInteger(n) ? String(n) : n.toLocaleString(locale(lang), { maximumFractionDigits: 1 })) + '%'

/** Orca's own bucket name, else the standard window name ("5 horas", "Week"…). */
export const windowLabel = (w: UsageWindow, lang: Lang = 'pt-BR') =>
  w.label ?? translate(lang, `usage.window.${w.kind}`)

export const providerName = (p: string) => p.charAt(0).toUpperCase() + p.slice(1)

export type Severity = 'ok' | 'warn' | 'crit'

// Known lengths of the windows Orca reports with fixed durations. Monthly has none here.
const WINDOW_MS: Partial<Record<UsageWindow['kind'], number>> = { '5h': 5 * 3_600_000, week: 7 * 86_400_000 }

export type PaceState = 'ok' | 'ahead' | 'exhausted'
/**
 * Ideal pace of a window: the share of its length already elapsed, from the time left until it resets.
 * `mark` is null for windows without a known length (monthly), without a reset time, or past their reset.
 * `state`: 'exhausted' at 100%, 'ahead' when used is above the mark, else 'ok'.
 */
export function pace(w: UsageWindow, now = Date.now()): { mark: number | null; state: PaceState } {
  const length = WINDOW_MS[w.kind]
  const left = w.resetsAt === null ? 0 : w.resetsAt - now
  const mark = length !== undefined && left > 0 ? Math.max(0, Math.min(100, ((length - left) / length) * 100)) : null
  const state: PaceState = w.used >= 100 ? 'exhausted' : mark !== null && w.used > mark ? 'ahead' : 'ok'
  return { mark, state }
}

/** One window: crit from 90% or when exhausted; warn from 70% or when ahead of its pace; else ok. */
export function windowSeverity(w: UsageWindow, now = Date.now()): Severity {
  const { state } = pace(w, now)
  return w.used >= 90 || state === 'exhausted' ? 'crit' : w.used >= 70 || state === 'ahead' ? 'warn' : 'ok'
}

const RANK: Severity[] = ['ok', 'warn', 'crit']
/** The worst of its windows. */
export function severity(p: ProviderUsage, now = Date.now()): Severity {
  return p.windows.reduce<Severity>((worst, w) => {
    const s = windowSeverity(w, now)
    return RANK.indexOf(s) > RANK.indexOf(worst) ? s : worst
  }, 'ok')
}

/** Current time, re-read every `ms` so the pace marks move without new data from Orca. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(timer)
  }, [ms])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Orca's own description when present, else a local time ("16:47", "ter. 00:00"/"Tue 00:00" or "05/01 00:00"). */
export function resetText(w: UsageWindow, now = Date.now(), lang: Lang = 'pt-BR'): string | null {
  if (w.reset) return w.reset
  if (w.resetsAt === null) return null
  const d = new Date(w.resetsAt),
    today = new Date(now)
  const time = pad(d.getHours()) + ':' + pad(d.getMinutes())
  if (d.toDateString() === today.toDateString()) return time
  if (w.resetsAt - now < 6 * 86_400_000)
    return d.toLocaleDateString(locale(lang), { weekday: 'short' }) + ' ' + time
  return lang === 'en'
    ? pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + time
    : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + time
}

/** "20% · 51%", "mês 5%" or "esgotado · volta 16:47" (in the given language). */
export function chipLabel(p: ProviderUsage, now = Date.now(), lang: Lang = 'pt-BR'): string {
  const full = p.windows.find((w) => w.used >= 100)
  if (full) {
    const back = resetText(full, now, lang)
    return translate(lang, 'usage.exhausted') + (back ? ' · ' + translate(lang, 'usage.backAt', { time: back }) : '')
  }
  const short = p.windows.filter((w) => w.kind !== 'month')
  if (short.length) return short.map((w) => percent(w.used, lang)).join(' · ')
  return translate(lang, 'usage.month', { value: percent(Math.max(...p.windows.map((w) => w.used)), lang) })
}

/** "atualizado há 3 min" / "desatualizado desde 15:30" (in the given language). */
export function freshness(p: ProviderUsage, now = Date.now(), lang: Lang = 'pt-BR'): string {
  if (p.stale) {
    const d = new Date(p.updatedAt)
    return translate(lang, 'usage.staleSince', { time: pad(d.getHours()) + ':' + pad(d.getMinutes()) })
  }
  const min = Math.floor((now - p.updatedAt) / 60_000)
  if (min < 1) return translate(lang, 'usage.updatedNow')
  if (min < 60) return translate(lang, 'usage.updatedMin', { n: min })
  return translate(lang, 'usage.updatedHours', { n: Math.floor(min / 60) })
}
