// Usage limits of each agent provider (5-hour, weekly and monthly windows), as
// measured by Orca itself in `orca account list`. The browser only ever gets
// what normalizeUsage() builds field by field: never e-mails, account ids or
// authentication metadata, which come in the same response.
import { call as orcaCall, type Call, type Row } from './orca.ts'

export type WindowKind = '5h' | 'week' | 'month'
export type UsageWindow = {
  kind: WindowKind
  /** Orca's own bucket name; null for the standard windows, which the client names by `kind`. */
  label: string | null
  used: number // percent, 0..100
  resetsAt: number | null // epoch ms
  reset: string | null // Orca's own description, e.g. "ter. 0:00" (shown as received)
}
export type ProviderUsage = {
  provider: string
  plan: string | null
  windows: UsageWindow[]
  updatedAt: number // when Orca measured it
  stale: boolean // last good values kept after a failed reading
}
export type Usage = { at: number; providers: ProviderUsage[]; error: string }

const MONTHLY_MINUTES = 40000 // ~28 days: buckets at least this long are monthly
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown, max = 40) =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null

function windowOf(w: unknown, kind: WindowKind, label: string | null = null): UsageWindow | null {
  if (!w || typeof w !== 'object') return null
  const row = w as Row
  const used = num(row.usedPercent)
  if (used === null) return null
  return {
    kind,
    label,
    used: Math.max(0, Math.min(100, used)),
    resetsAt: num(row.resetsAt),
    reset: text(row.resetDescription),
  }
}

/** Providers with fresh, usable windows. Anything else (flags, targets, account lists, failures) is left out. */
export function normalizeUsage(rateLimits: unknown, at: number): ProviderUsage[] {
  const out: ProviderUsage[] = []
  if (!rateLimits || typeof rateLimits !== 'object') return out
  for (const value of Object.values(rateLimits as Row)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const v = value as Row
    const provider = typeof v.provider === 'string' && /^[a-z0-9_-]{1,32}$/i.test(v.provider) ? v.provider : null
    if (!provider || v.error || (v.status && v.status !== 'ok')) continue
    const windows = [
      windowOf(v.session, '5h'),
      windowOf(v.weekly, 'week'),
      windowOf(v.monthly, 'month'),
    ].filter((w): w is UsageWindow => !!w)
    if (!windows.length && Array.isArray(v.buckets))
      for (const b of v.buckets as Row[])
        if ((num(b?.windowMinutes) ?? 0) >= MONTHLY_MINUTES) {
          const w = windowOf(b, 'month', text(b.name))
          if (w) windows.push(w)
        }
    if (!windows.length) continue
    out.push({
      provider,
      plan: text(v.planType, 24),
      windows,
      updatedAt: num(v.updatedAt) ?? at,
      stale: false,
    })
  }
  return out
}

// Reads on demand (only when someone asks), at most one CLI call at a time,
// and keeps each provider's last good values to show them as stale.
export class UsageReader {
  private last = new Map<string, ProviderUsage>()
  private value: Usage | null = null
  private inflight: Promise<Usage> | null = null
  constructor(
    private invoke: Call = orcaCall,
    private now: () => number = Date.now,
    private maxAge = 55_000,
  ) {}
  read(): Promise<Usage> {
    if (this.value && this.now() - this.value.at < this.maxAge) return Promise.resolve(this.value)
    return (this.inflight ??= this.refresh().finally(() => {
      this.inflight = null
    }))
  }
  private async refresh(): Promise<Usage> {
    const at = this.now()
    let fresh: ProviderUsage[] = [],
      error = ''
    try {
      const result = await this.invoke(['account', 'list'], { host: true })
      fresh = normalizeUsage(result?.rateLimits, at)
    } catch (e) {
      error = (e as Error).message || 'usage_unavailable'
    }
    for (const p of fresh) this.last.set(p.provider, p)
    const ok = new Set(fresh.map((p) => p.provider))
    const providers = [...this.last.values()].map((p) => (ok.has(p.provider) ? p : { ...p, stale: true }))
    return (this.value = { at, providers, error })
  }
}
