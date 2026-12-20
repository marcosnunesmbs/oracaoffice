import { existsSync } from 'node:fs'
import path from 'node:path'
import { call, type Call, type Inventory, type Row } from './orca.ts'
import { userData } from './theme.ts'

// Which model each agent session uses. Orca's CLI doesn't say (`agent list`,
// `show` and `read` carry no model), so it is read, read-only, from Orca's own
// session store, the same way the theme reads its settings. Only the record's
// `options.model` string is ever pulled out (json_extract in SQLite): account
// homes, handles and the rest of the record never leave that database. Orca's
// display name for the id ("Opus 5.5") comes from the CLI's `agent models`.

export const sessionStore = () => path.join(userData(), 'agent-session-domain.db')
// Model ids are short slugs ("claude-opus-5-5", "gpt-6.3-astra"); anything else is dropped.
const MODEL_ID = /^[A-Za-z0-9][\w.:/@+-]{0,79}$/
const AGENT_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/
const LABEL_MAX = 60

export async function readSessionModels(ids: string[], file = sessionStore()): Promise<Map<string, string> | null> {
  const models = new Map<string, string>()
  if (!ids.length) return models
  if (!existsSync(file)) return null
  const { DatabaseSync } = await import('node:sqlite')
  let db: InstanceType<typeof DatabaseSync> | undefined
  try {
    db = new DatabaseSync(file, { readOnly: true })
    // Orca writes to it all the time; wait a moment for its lock instead of failing at once
    db.exec('pragma busy_timeout = 250')
    const rows = db
      .prepare(
        `select session_id as id,
           case when json_valid(record_json) then json_extract(record_json, '$.options.model') end as model
         from agent_session_records where session_id in (${ids.map(() => '?').join(',')})`,
      )
      .all(...ids) as { id: string; model: unknown }[]
    for (const r of rows) if (typeof r.model === 'string' && MODEL_ID.test(r.model)) models.set(r.id, r.model)
    return models
  } catch {
    return null
  } finally {
    db?.close()
  }
}

// `agent models --agent <id>` → id (and the id it resolves to) → label, field by field.
export function normalizeModelNames(result: Row): Map<string, string> {
  const names = new Map<string, string>()
  for (const m of Array.isArray(result?.models) ? result.models : []) {
    const label = typeof m?.label === 'string' ? m.label.trim().slice(0, LABEL_MAX) : ''
    if (!label) continue
    for (const id of [m.id, m.resolvedModel])
      if (typeof id === 'string' && MODEL_ID.test(id) && !names.has(id)) names.set(id, label)
  }
  return names
}

// Orca's model catalog per agent, read only when a session needs it, one CLI call
// at a time, refreshed every `every` ms (sooner, `retry`, after a failure). A
// name that isn't known yet is '' and shows up on a later inventory round.
export class ModelNames {
  private names = new Map<string, Map<string, string>>()
  private next = new Map<string, number>()
  // queued or being read: never asked twice at once
  private wanted = new Set<string>()
  private busy = false
  constructor(
    private invoke: Call = call,
    private every = 30 * 60_000,
    private retry = 5 * 60_000,
  ) {}
  name(agent: string, id: string, now = Date.now()) {
    if (!AGENT_ID.test(agent)) return ''
    if ((this.next.get(agent) ?? 0) <= now && !this.wanted.has(agent)) {
      this.wanted.add(agent)
      void this.drain()
    }
    return this.names.get(agent)?.get(id) ?? ''
  }
  private async drain() {
    if (this.busy) return
    this.busy = true
    try {
      for (let agent; (agent = this.wanted.values().next().value); ) {
        try {
          this.names.set(agent, normalizeModelNames(await this.invoke(['agent', 'models', '--agent', agent])))
          this.next.set(agent, Date.now() + this.every)
        } catch {
          this.next.set(agent, Date.now() + this.retry)
        }
        this.wanted.delete(agent)
      }
    } finally {
      this.busy = false
    }
  }
}

// Adds `model`/`modelName` to every person of an inventory. The store is read at
// most every `every` ms (or at once when a new session shows up); when it can't
// be read the last known models stay.
export class SessionModels {
  private known = new Map<string, string>()
  private at = 0
  constructor(
    private read: (ids: string[]) => Promise<Map<string, string> | null> = (ids) => readSessionModels(ids),
    private names = new ModelNames(),
    private every = 10_000,
  ) {}
  async attach(inventory: Inventory, now = Date.now()): Promise<Inventory> {
    const ids = inventory.people.map((p) => p.id)
    if (now - this.at >= this.every || ids.some((id) => !this.known.has(id))) {
      const read = await this.read(ids)
      if (read) {
        // ids the store doesn't list are remembered as '' so they don't force a read every round
        this.known = new Map(ids.map((id) => [id, read.get(id) ?? '']))
        this.at = now
      }
    }
    return {
      ...inventory,
      people: inventory.people.map((p) => {
        const model = this.known.get(p.id) ?? ''
        return model ? { ...p, model, modelName: this.names.name(p.provider, model, now) } : p
      }),
    }
  }
}
