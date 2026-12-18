// "/" suggestions in the station's message field: which skills an agent has and how to call them.
import type { Skill } from '../server/skills'

// Orca lists Antigravity's skills under the shared "agent-skills" provider.
const ALIASES: Record<string, string> = { antigravity: 'agent-skills' }
// Codex calls skills with "$name"; every other provider uses "/name".
const INVOKE: Record<string, string> = { codex: '$' }
const LIMIT = 50

export const invokePrefix = (provider: string) => INVOKE[provider] || '/'

// The text after "/" (or "$" for Codex) while the draft is still a bare command;
// null when suggestions don't apply (terminal agents, text after a space, no prefix).
export function skillQuery(draft: string, person: { kind: string; provider: string }): string | null {
  if (person.kind !== 'chat') return null
  const m = /^([/$])([^\s]*)$/.exec(draft)
  if (!m || (m[1] === '$' && invokePrefix(person.provider) !== '$')) return null
  return m[2]
}

// Skills of this provider whose name contains the query; names starting with it come first.
export function suggest(skills: Skill[], provider: string, query: string, limit = LIMIT): Skill[] {
  const keys = new Set([provider, ALIASES[provider]].filter(Boolean))
  const q = query.toLowerCase()
  return skills
    .filter((s) => s.providers.some((p) => keys.has(p)) && s.name.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit)
}

let cache: Promise<Skill[]> | null = null
// One request per page; a failed request is retried the next time someone types "/".
export function loadSkills(): Promise<Skill[]> {
  return (cache ??= fetch('/api/skills')
    .then((r) => (r.ok ? r.json() : Promise.reject(Error('HTTP ' + r.status))))
    .then((d: { skills?: Skill[] }) => d.skills || [])
    .catch(() => {
      cache = null
      return []
    }))
}
