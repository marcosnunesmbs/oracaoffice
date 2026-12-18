// Provider usage limits shown as HUD chips: polling /api/usage plus the pure
// helpers that turn a provider's windows into labels, severity and reset text.
import { useEffect, useState } from 'react'
import type { ProviderUsage, Usage, UsageWindow } from '../server/usage'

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

export const percent = (n: number) =>
  (Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })) + '%'

export const providerName = (p: string) => p.charAt(0).toUpperCase() + p.slice(1)

export type Severity = 'ok' | 'warn' | 'crit'
/** By the most consumed window: < 70 ok, 70–89 warn, ≥ 90 crit. */
export function severity(p: ProviderUsage): Severity {
  const top = Math.max(...p.windows.map((w) => w.used))
  return top >= 90 ? 'crit' : top >= 70 ? 'warn' : 'ok'
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Orca's own description when present, else pt-BR time ("16:47", "ter. 00:00" or "05/01 00:00"). */
export function resetText(w: UsageWindow, now = Date.now()): string | null {
  if (w.reset) return w.reset
  if (w.resetsAt === null) return null
  const d = new Date(w.resetsAt),
    today = new Date(now)
  const time = pad(d.getHours()) + ':' + pad(d.getMinutes())
  if (d.toDateString() === today.toDateString()) return time
  if (w.resetsAt - now < 6 * 86_400_000)
    return d.toLocaleDateString('pt-BR', { weekday: 'short' }) + ' ' + time
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + time
}

/** "claude 20% · 51%", "copilot mês 5%" or "codex esgotado · volta 16:47". */
export function chipLabel(p: ProviderUsage, now = Date.now()): string {
  const full = p.windows.find((w) => w.used >= 100)
  if (full) {
    const back = resetText(full, now)
    return p.provider + ' esgotado' + (back ? ' · volta ' + back : '')
  }
  const short = p.windows.filter((w) => w.kind !== 'month')
  if (short.length) return p.provider + ' ' + short.map((w) => percent(w.used)).join(' · ')
  return p.provider + ' mês ' + percent(Math.max(...p.windows.map((w) => w.used)))
}

/** "atualizado há 3 min" / "desatualizado desde 15:30". */
export function freshness(p: ProviderUsage, now = Date.now()): string {
  if (p.stale) {
    const d = new Date(p.updatedAt)
    return 'desatualizado desde ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  }
  const min = Math.floor((now - p.updatedAt) / 60_000)
  if (min < 1) return 'atualizado agora'
  if (min < 60) return 'atualizado há ' + min + ' min'
  return 'atualizado há ' + Math.floor(min / 60) + ' h'
}
