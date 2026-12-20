import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { normalize, type Inventory } from '../server/orca.ts'
import { ModelNames, normalizeModelNames, readSessionModels, SessionModels } from '../server/models.ts'

const tick = () => new Promise((r) => setTimeout(r, 0))

test('a pessoa leva a branch do seu worktree, sem refs/heads/', () => {
  const inv = normalize(
    { repos: [{ id: 'r1', displayName: 'orca-office' }] },
    {
      worktrees: [
        { id: 'r1::E:/a', repoId: 'r1', branch: 'refs/heads/feat/x' },
        { id: 'r1::E:/b', repoId: 'r1', branch: null },
      ],
    },
    {
      agents: [
        { orcaSessionId: 's1', worktreeId: 'r1::E:/a', agent: 'claude', kind: 'chat', state: 'idle' },
        { orcaSessionId: 's2', worktreeId: 'r1::E:/b', agent: 'codex', kind: 'chat', state: 'idle' },
        { orcaSessionId: 's3', worktreeId: 'folder:1', agent: 'codex', kind: 'chat', state: 'idle' },
      ],
    },
    { terminals: [] },
  )
  assert.deepEqual(
    inv.people.map((p) => [p.id, p.branch, p.model, p.modelName]),
    [
      ['s1', 'feat/x', '', ''],
      ['s2', '', '', ''],
      ['s3', '', '', ''],
    ],
  )
})

test('o modelo sai só de options.model do registro da sessão, e nada mais', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'orca-models-'))
  const file = path.join(dir, 'agent-session-domain.db')
  try {
    const db = new DatabaseSync(file)
    db.exec('create table agent_session_records (session_id text primary key, record_json text not null)')
    const put = db.prepare('insert into agent_session_records values (?, ?)')
    put.run('s1', JSON.stringify({ accountHome: 'C:/Users/x/secret', options: { model: 'claude-opus-5-5', effort: 'high' } }))
    put.run('s2', JSON.stringify({ options: {} }))
    put.run('s3', '{not json')
    put.run('s4', JSON.stringify({ options: { model: '<img src=x>' } }))
    put.run('s5', JSON.stringify({ options: { model: 'gpt-6.3-astra' } }))
    db.close()
    const models = await readSessionModels(['s1', 's2', 's3', 's4', 'missing'], file)
    assert.deepEqual([...models!], [['s1', 'claude-opus-5-5']])
    assert.deepEqual([...(await readSessionModels([], file))!], [])
    assert.equal(await readSessionModels(['s1'], path.join(dir, 'none.db')), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('nomes dos modelos vêm do agent models, campo a campo', () => {
  const names = normalizeModelNames({
    agent: 'claude',
    models: [
      { id: 'claude-opus-5-5', resolvedModel: 'claude-opus-5-5', label: 'Opus 5.5', description: 'x', efforts: [] },
      { id: 'default', resolvedModel: 'claude-sonnet-5-5', label: 'Sonnet 5.5' },
      { id: 'no-label' },
      { id: '../../etc', label: 'Bad' },
    ],
  })
  assert.deepEqual([...names], [
    ['claude-opus-5-5', 'Opus 5.5'],
    ['default', 'Sonnet 5.5'],
    ['claude-sonnet-5-5', 'Sonnet 5.5'],
  ])
  assert.deepEqual([...normalizeModelNames({})], [])
})

test('o catálogo de cada agente é lido uma vez por vez, guardado e refeito depois de falhar', async () => {
  const calls: string[][] = []
  let fail = true
  const names = new ModelNames(
    async (args) => {
      calls.push(args)
      if (args[3] === 'codex' && fail) throw new Error('orca_unavailable')
      return { models: [{ id: args[3] + '-m', label: args[3] + ' M' }] }
    },
    60_000,
    5_000,
  )
  assert.equal(names.name('claude', 'claude-m'), '')
  assert.equal(names.name('codex', 'codex-m'), '')
  assert.equal(names.name('claude', 'claude-m'), '', 'already queued: no second call')
  assert.equal(names.name('Bad Agent', 'x'), '')
  await tick()
  await tick()
  await tick()
  assert.deepEqual(calls, [
    ['agent', 'models', '--agent', 'claude'],
    ['agent', 'models', '--agent', 'codex'],
  ])
  assert.equal(names.name('claude', 'claude-m'), 'claude M')
  assert.equal(names.name('codex', 'codex-m'), '', 'failed: nothing yet, and no retry before 5 s')
  assert.equal(calls.length, 2)
  fail = false
  assert.equal(names.name('codex', 'codex-m', Date.now() + 6_000), '')
  await tick()
  assert.equal(names.name('codex', 'codex-m'), 'codex M')
  assert.equal(calls.length, 3)
})

test('attach preenche modelo e nome, lê o banco no máximo a cada 10 s e guarda o último', async () => {
  const person = (id: string, provider = 'claude') =>
    normalize(
      { repos: [] },
      { worktrees: [] },
      { agents: [{ orcaSessionId: id, agent: provider, kind: 'chat', state: 'idle' }] },
      { terminals: [] },
    ).people[0]
  const inv = (...people: Inventory['people']): Inventory => ({ projects: [], people, screens: [], partial: false })
  const reads: string[][] = []
  let answer: Map<string, string> | null = new Map([['a', 'claude-opus-5-5']])
  const names = new ModelNames(async () => ({ models: [{ id: 'claude-opus-5-5', label: 'Opus 5.5' }] }))
  const models = new SessionModels(async (ids) => (reads.push(ids), answer), names, 10_000)
  let out = await models.attach(inv(person('a'), person('b')), 1_000)
  assert.deepEqual(out.people.map((p) => [p.model, p.modelName]), [['claude-opus-5-5', ''], ['', '']])
  await tick()
  out = await models.attach(inv(person('a'), person('b')), 2_000)
  assert.equal(reads.length, 1, 'known sessions: no new read within 10 s')
  assert.deepEqual(out.people.map((p) => [p.model, p.modelName]), [['claude-opus-5-5', 'Opus 5.5'], ['', '']])
  await models.attach(inv(person('a'), person('c')), 3_000)
  assert.equal(reads.length, 2, 'a new session reads at once')
  answer = null
  out = await models.attach(inv(person('a')), 20_000)
  assert.equal(reads.length, 3)
  assert.equal(out.people[0].model, 'claude-opus-5-5', 'an unreadable store keeps the last models')
})
