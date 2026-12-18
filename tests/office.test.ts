import test from 'node:test'
import assert from 'node:assert/strict'
import { Feed, empty, reconcile } from '../server/feed.ts'
import { normalize, messageArgs } from '../server/orca.ts'
import { allocate, applyPacket, initial } from '../src/data.ts'

const trees = {
  worktrees: [
    { id: 'a::C:/one', repoId: 'a' },
    { id: 'a::C:/two', repoId: 'a' },
  ],
}
const repos = {
  repos: [
    { id: 'a', displayName: 'Alpha' },
    { id: 'b', displayName: 'Vazia' },
  ],
}
const agents = {
  agents: [
    {
      orcaSessionId: '1',
      worktreeId: 'a::C:/one',
      title: 'Codex',
      agent: 'codex',
      kind: 'chat',
      state: 'working',
    },
    {
      orcaSessionId: '2',
      worktreeId: 'a::C:/two',
      title: 'Codex',
      agent: 'codex',
      kind: 'terminal',
      state: 'done',
      paneKey: 't:p',
    },
  ],
}
const terminals = {
  terminals: [
    { handle: 'screen', worktreeId: 'a::C:/two', tabId: 't', leafId: 'p' },
    { handle: 'shared', worktreeId: 'a::C:/one', tabId: 't', leafId: 'p' },
  ],
}
const data = normalize(repos, trees, agents, terminals)
test('inventário associa pelo workspace e painel e preserva salas vazias', () => {
  assert.equal(data.projects.length, 2)
  assert.equal(data.people.length, 2)
  assert.equal(data.people[0].screen, '')
  assert.equal(data.people[1].screen, 'screen')
  const partial = normalize(
    repos,
    trees,
    { agents: [{ orcaSessionId: '3' }], truncated: true },
    terminals,
  )
  assert.equal(partial.people[0].state, 'unknown')
  assert.equal(partial.partial, true)
})
test('mensagens seguem o destino correto inclusive quando o terminal expira', () => {
  assert.deepEqual(messageArgs(data.people[0], data.screens, 'Olá'), [
    'agent',
    'send',
    'orca_session_id:1',
    'Olá',
  ])
  assert.equal(messageArgs(data.people[1], data.screens, 'Olá')[3], 'screen')
  assert.throws(() => messageArgs(data.people[1], [], 'Olá'))
  assert.throws(() =>
    messageArgs({ ...data.people[1], state: 'sleeping' }, data.screens, 'Olá'),
  )
})
test('fim de turno observado uma vez, pergunta preservada e reconexão silenciosa', () => {
  const end = {
    ...data,
    people: data.people.map((p) => ({
      ...p,
      state: 'done',
      reply: 'Qual caminho?',
    })),
  }
  assert.deepEqual(reconcile(empty, end, false).notes, [])
  assert.deepEqual(reconcile(data, end, true).notes, [
    { id: '1', text: 'Qual caminho?' },
  ])
  assert.deepEqual(reconcile(end, end, true).notes, [])
  assert.deepEqual(reconcile(data, end, false).notes, [])
  assert.equal(
    reconcile(data, { ...end, people: [] }, false).data.people[0].state,
    'unknown',
  )
})
test('assentos persistem com outra ilha e ordem de listagem diferente', () => {
  const people = Array.from({ length: 9 }, (_, i) => ({
    ...data.people[0],
    id: String(i),
  }))
  const original = allocate({}, people.slice(0, 4))
  const expanded = allocate(original, people.slice().reverse())
  const reload = allocate(JSON.parse(JSON.stringify(expanded)), people)
  assert.deepEqual(expanded, reload)
  assert.equal(new Set(Object.values(reload.a)).size, 9)
  for (const p of people.slice(0, 4))
    assert.equal(original.a[p.id], reload.a[p.id])
})
test('dois clientes compartilham um ciclo e recuperam falhas', async () => {
  let calls = 0,
    inFlight = 0,
    max = 0
  const feed = new Feed(async () => {
    calls++
    inFlight++
    max = Math.max(max, inFlight)
    await new Promise((r) => setTimeout(r, 8))
    inFlight--
    if (calls === 2) throw Error('offline')
    return data
  }, 3)
  const errors: string[] = [],
    versions: number[] = []
  let state = initial
  const off = feed.subscribe((p) => {
    state = applyPacket(state, p)
    errors.push(p.error)
    versions.push(p.revision)
  })
  const end = feed.subscribe(() => {})
  while (calls < 4) await new Promise((r) => setTimeout(r, 5))
  off()
  end()
  const count = calls
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(calls, count)
  assert.equal(max, 1)
  assert.ok(errors.includes('offline'))
  assert.equal(state.error, '')
  assert.equal(state.people.length, 2)
  assert.deepEqual(versions, [0, 1, 2, 3])
})
