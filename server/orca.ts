import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync } from 'node:fs'
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const execute = promisify(execFile)
export type Row = Record<string, any>
// `host: true` drops `--environment local`: host-only commands such as
// `account list` refuse it ("does not retarget") and always read this machine.
export type Call = (args: string[], options?: { host?: boolean }) => Promise<Row>
export const call: Call = async (args, options = {}) => {
  const installed = path.join(
    process.env.LOCALAPPDATA || '',
    'Programs/orca/resources/bin/orca.exe',
  )
  const binary =
    process.env.ORCA_CLI_COMMAND ||
    (existsSync(installed)
      ? installed
      : process.platform === 'linux'
        ? 'orca-ide'
        : 'orca')
  let output: string
  try {
    output = (
      await execute(binary, [...args, ...(options.host ? [] : ['--environment', 'local']), '--json'], {
        timeout: 25000,
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
        encoding: 'utf8',
      })
    ).stdout
  } catch (error: any) {
    if (!error.stdout)
      throw new Error(
        error.code === 'ENOENT'
          ? 'orca_cli_missing'
          : 'orca_unavailable',
      )
    output = error.stdout
  }
  const envelope = JSON.parse(output)
  if (envelope.error || !envelope.result)
    throw new Error(envelope.error?.message || 'orca_no_result')
  return envelope.result
}

// States the office knows; anything else is shown as `unknown` (the client names them).
const STATES = new Set(['working', 'done', 'idle', 'sleeping', 'attention', 'unknown'])
const key = (s: string = '') => s.replaceAll('\\', '/').toLowerCase()
function activity(a: Row) {
  if (
    a.sleeping ||
    a.asleep ||
    ['sleeping', 'asleep', 'hibernated'].includes(a.state)
  )
    return 'sleeping'
  if (
    [
      'blocked',
      'waiting_for_user',
      'needs-input',
      'waiting-for-input',
      'needs_attention',
      'waiting',
    ].includes(a.state)
  )
    return 'attention'
  return STATES.has(a.state) ? a.state : 'unknown'
}
export function normalize(repos: Row, trees: Row, agents: Row, terminals: Row) {
  const projects = (repos.repos as Row[]).map((r) => ({
    id: String(r.id),
    name: String(r.displayName || r.path || r.id),
  }))
  const treeMap = new Map((trees.worktrees as Row[]).map((t) => [key(t.id), t]))
  function project(id: string) {
    return String(treeMap.get(key(id))?.repoId || id?.split('::')[0] || '')
  }
  const screens = (terminals.terminals as Row[])
    .filter((t) => !t.executionHostId || t.executionHostId === 'local')
    .map((t) => ({
      id: String(t.handle),
      project: project(t.worktreeId),
      workspace: key(t.worktreeId),
      pane: t.tabId && t.leafId ? t.tabId + ':' + t.leafId : '',
      title: String(t.paneTitle || t.title || 'Terminal'),
      live: t.connected !== false && !t.orphaned,
    }))
  const people = (agents.agents as Row[])
    .filter((a) => a.orcaSessionId && (!a.hostId || a.hostId === 'local'))
    .map((a) => {
      const screen =
        a.kind === 'terminal' &&
        a.paneKey &&
        screens.find(
          (t) => t.workspace === key(a.worktreeId) && t.pane === a.paneKey,
        )
      const branch = treeMap.get(key(a.worktreeId))?.branch
      return {
        id: String(a.orcaSessionId),
        lastSeen: 0,
        // first complete read that no longer listed this session (0 while listed)
        missing: 0,
        project: project(a.worktreeId),
        workspace: String(a.workspace || a.worktreeId || ''),
        provider: String(a.agent || 'Agente'),
        title: String(a.title || a.agent || 'Sessão'),
        kind: String(a.kind),
        state: activity(a),
        screen: screen?.id || '',
        reply:
          typeof a.lastAssistantMessage === 'string'
            ? a.lastAssistantMessage.slice(0, 180)
            : '',
        stamp: String(a.updatedAt || ''),
        // the workspace's checked-out branch ('' when detached or not a git worktree)
        branch: typeof branch === 'string' ? branch.replace(/^refs\/heads\//, '') : '',
        // filled by `SessionModels.attach` (server/models.ts): the model id and Orca's name for it
        model: '',
        modelName: '',
      }
    })
  return {
    projects,
    people,
    screens,
    partial: Boolean(
      agents.truncated ||
        terminals.truncated ||
        trees.truncated ||
        repos.truncated,
    ),
  }
}
export async function inventory(invoke: Call = call) {
  const [repos, trees, agents, terminals] = await Promise.all(
    [
      ['repo', 'list'],
      ['worktree', 'list', '--limit', '10000'],
      ['agent', 'list'],
      ['terminal', 'list', '--limit', '10000'],
    ].map((args) => invoke(args)),
  )
  if (agents.truncated && trees.worktrees.length) {
    const byId = new Map(
      (agents.agents as Row[]).map((a) => [a.orcaSessionId, a]),
    )
    let partial = Boolean(trees.truncated)
    for (const tree of trees.worktrees) {
      const page = await invoke([
        'agent',
        'list',
        '--worktree',
        'id:' + tree.id,
      ])
      for (const agent of page.agents) byId.set(agent.orcaSessionId, agent)
      partial ||= Boolean(page.truncated)
    }
    // Folder-only workspaces cannot all be enumerated by worktree list.
    agents.agents = Array.from(byId.values())
    agents.truncated =
      partial || repos.repos.some((r: Row) => r.kind === 'folder')
  }
  return normalize(repos, trees, agents, terminals)
}
export type Inventory = Awaited<ReturnType<typeof inventory>>
export type Person = Inventory['people'][number]
export type Screen = Inventory['screens'][number]
export type Project = Inventory['projects'][number]
export function messageArgs(p: Person, screens: Screen[], message: string) {
  if (p.state === 'sleeping' || p.state === 'unknown')
    throw new Error('session_unavailable')
  if (p.kind === 'chat')
    return ['agent', 'send', 'orca_session_id:' + p.id, message]
  if (!screens.some((t) => t.live && t.id === p.screen))
    throw new Error('terminal_unavailable')
  return [
    'orchestration',
    'send',
    '--to',
    p.screen,
    '--subject',
    'Orca Office',
    '--body',
    message,
  ]
}

export async function deliverMessage(p: Person, screens: Screen[], text: string, invoke: Call = call) {
  const args = messageArgs(p, screens, text)
  if (p.kind === 'chat') return invoke(args)
  const directory = await mkdtemp(path.join(tmpdir(), 'orca-office-mail-'))
  const file = path.join(directory, 'message.txt')
  try {
    await writeFile(file, text, {mode:0o600})
    return await invoke([...args.slice(0,-2),'--body-file',file])
  } finally {
    await unlink(file).catch((error: NodeJS.ErrnoException)=>{if(error.code!=='ENOENT')throw error})
    await rmdir(directory)
  }
}
