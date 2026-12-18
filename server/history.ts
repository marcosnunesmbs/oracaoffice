// What the station shows of an `agent read`: the messages, whether the turn is still
// running, and the name of the tool in use. Other tool fields never leave the server.
export type HistoryView = {
  messages: { role: string; text: string }[]
  limited: boolean
  working: boolean
  tool: string
}
const TOOL = /^[\w.:-]{1,40}$/
export function historyView(read: any): HistoryView {
  const entries: any[] = Array.isArray(read?.entries) ? read.entries : []
  const working = read?.state === 'working'
  let tool = ''
  if (working)
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i]
      if (e?.kind !== 'tool') continue
      if (e.state === 'running' && typeof e.name === 'string' && TOOL.test(e.name)) tool = e.name
      break
    }
  return {
    messages: entries
      .filter((e) => e?.kind === 'message' && typeof e.text === 'string')
      .map((e) => ({ role: String(e.role), text: e.text })),
    limited: !!read?.limited,
    working,
    tool,
  }
}
// The worktree that holds a session, from `agent show`. Orca can only switch to terminal tabs;
// for a chat the closest it offers is opening this worktree.
export function revealWorktree(show: any): string {
  const places: any[] = Array.isArray(show?.places) ? show.places : []
  for (const p of places) {
    const id = typeof p?.worktreeId === 'string' ? p.worktreeId : ''
    if (id && id.length <= 400 && !/[\r\n]/.test(id)) return id
  }
  return ''
}
