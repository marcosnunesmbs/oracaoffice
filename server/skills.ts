// Installed skills from `orca skills installed`, reduced to what the station's
// "/" suggestions need. Paths, ids and source labels never leave the server.
import { call as orcaCall, type Call } from './orca.ts'

export type Skill = { name: string; description: string; providers: string[] }
export type Skills = { at: number; skills: Skill[]; error: string }

// Something a user can type after "/" or "$": no spaces, no control characters.
const NAME = /^[\w.:-]{1,80}$/
export function normalizeSkills(raw: unknown): Skill[] {
  const list = Array.isArray((raw as { skills?: unknown })?.skills)
    ? ((raw as { skills: unknown[] }).skills)
    : []
  const byName = new Map<string, Skill>()
  for (const item of list) {
    const s = item as Record<string, unknown>
    const name = typeof s.name === 'string' ? s.name.trim() : ''
    if (!NAME.test(name)) continue
    const providers = Array.isArray(s.providers)
      ? s.providers.filter((p): p is string => typeof p === 'string' && p.length > 0)
      : []
    if (!providers.length) continue
    const text = typeof s.description === 'string' ? s.description.replace(/\s+/g, ' ').trim() : ''
    const description = text.length > 200 ? text.slice(0, 199).trimEnd() + '…' : text
    // The same name can come from several sources: merge providers, keep the first description.
    const known = byName.get(name)
    if (known) {
      for (const p of providers) if (!known.providers.includes(p)) known.providers.push(p)
      if (!known.description) known.description = description
    } else byName.set(name, { name, description, providers: [...new Set(providers)] })
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

// Reads on demand, one CLI call at a time, caches ~60 s and keeps the last good list on failure.
export class SkillReader {
  private value: Skills | null = null
  private good: Skill[] = []
  private inflight: Promise<Skills> | null = null
  constructor(
    private invoke: Call = orcaCall,
    private now: () => number = Date.now,
    private maxAge = 60_000,
  ) {}
  read(): Promise<Skills> {
    if (this.value && this.now() - this.value.at < this.maxAge) return Promise.resolve(this.value)
    return (this.inflight ??= this.refresh().finally(() => {
      this.inflight = null
    }))
  }
  private async refresh(): Promise<Skills> {
    const at = this.now()
    try {
      this.good = normalizeSkills(await this.invoke(['skills', 'installed']))
      return (this.value = { at, skills: this.good, error: '' })
    } catch (e) {
      const error = (e as Error).message || 'Skills indisponíveis.'
      return (this.value = { at, skills: this.good, error })
    }
  }
}
