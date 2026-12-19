import { inventory, type Inventory } from './orca.ts'
export const empty: Inventory = {
  projects: [],
  people: [],
  screens: [],
  partial: false,
}
export type Note = { id: string; text: string }
// Orca never confirms that a session ended: closing its window just drops it
// from `agent list`. A session missing from complete reads for this long is
// treated as closed. Terminals get longer because one put to sleep mid-turn
// also leaves the list until it reports again.
export const grace = (kind: string) => (kind === 'chat' ? 60_000 : 300_000)
export function reconcile(
  old: Inventory,
  next: Inventory,
  continuous: boolean,
  previousAt = 0,
  now = Date.now(),
) {
  const notes: Note[] = []
  const previous = new Map(old.people.map((p) => [p.id, p]))
  const people = next.people.map((p) => {
    if (
      continuous &&
      previous.get(p.id)?.state === 'working' &&
      p.state === 'done'
    )
      notes.push({ id: p.id, text: p.reply || 'Turno encerrado' })
    previous.delete(p.id)
    return p
  })
  const projects = [...next.projects]
  if (next.partial) {
    const seen = new Set(projects.map((p) => p.id))
    projects.push(...old.projects.filter((p) => !seen.has(p.id)))
  }
  for (const p of previous.values()) {
    if (!projects.some((r) => r.id === p.project)) continue
    // Only a complete read counts as absence; a partial one proves nothing.
    const missing = next.partial ? p.missing : p.missing || now
    if (missing && now - missing >= grace(p.kind)) continue
    people.push({
      ...p,
      state: 'unknown',
      screen: '',
      lastSeen: p.lastSeen || previousAt,
      missing,
    })
  }
  return { data: { ...next, projects, people }, notes }
}
export type Packet = {
  revision: number
  at: number
  ms: number
  error: string
  partial: boolean
  base: boolean
  projects: Inventory['projects']
  people: Inventory['people']
  screens: Inventory['screens']
  removed: Record<string, string[]>
  notes: Note[]
}
function difference<T extends { id: string }>(previous: T[], next: T[]) {
  const old = new Map(previous.map((row) => [row.id, JSON.stringify(row)]))
  const changed = next.filter((row) => old.get(row.id) !== JSON.stringify(row))
  const ids = new Set(next.map((r) => r.id))
  return {
    changed,
    removed: previous.filter((r) => !ids.has(r.id)).map((r) => r.id),
  }
}
export class Feed {
  data = empty
  revision = 0
  at = 0
  ms = 0
  error = ''
  private listeners = new Set<(p: Packet) => void>()
  private timer?: ReturnType<typeof setTimeout>
  private running = false
  private continuous = false
  private failures = 0
  onInventory?: (packet: Packet, data: Inventory) => void
  constructor(
    private read = inventory,
    private delay = 2000,
  ) {}
  base(): Packet {
    return {
      ...this.data,
      revision: this.revision,
      at: this.at,
      ms: this.ms,
      error: this.error,
      base: true,
      removed: {},
      notes: [],
    }
  }
  subscribe(fn: (p: Packet) => void) {
    if (!this.listeners.size && this.at && !this.running)
      this.error = 'inventory_refreshing'
    this.listeners.add(fn)
    fn(this.base())
    if (!this.timer && !this.running) void this.poll()
    return () => {
      this.listeners.delete(fn)
      if (!this.listeners.size) {
        clearTimeout(this.timer)
        this.timer = undefined
        this.continuous = false
      }
    }
  }
  private async poll() {
    this.running = true
    const started = Date.now()
    const old = this.data
    let notes: Note[] = []
    try {
      const next = await this.read()
      const update = reconcile(
        old,
        next,
        this.continuous && !next.partial,
        this.at,
      )
      this.data = update.data
      notes = update.notes
      this.at = Date.now()
      this.error = ''
      this.failures = 0
      this.continuous = !next.partial && this.listeners.size > 0
    } catch (e) {
      this.error = (e as Error).message
      this.continuous = false
      this.failures++
    }
    this.ms = Date.now() - started
    this.revision++
    const p = this.base()
    p.base = false
    p.notes = notes
    for (const k of ['projects', 'people', 'screens'] as const) {
      const diff = difference<{ id: string }>(old[k], this.data[k])
      Object.assign(p, { [k]: diff.changed })
      p.removed[k] = diff.removed
    }
    if (!p.error) this.onInventory?.(p, this.data)
    this.listeners.forEach((fn) => fn(p))
    this.running = false
    if (this.listeners.size)
      this.timer = setTimeout(
        () => {
          this.timer = undefined
          void this.poll()
        },
        Math.min(30000, this.delay * 2 ** Math.min(this.failures, 4)),
      )
  }
}
