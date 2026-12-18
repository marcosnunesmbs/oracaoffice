import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSkills, SkillReader } from '../server/skills.ts'

const raw = {
  skills: [
    { id: 'a1', name: 'openspec-explore', description: '  Explora\n ideias ', providers: ['agent-skills', 'claude'], sourceKind: 'home', sourceLabel: 'C:/Users/x/.agents/skills' },
    { id: 'a2', name: 'skill-creator', description: 'Cria skills', providers: ['claude'], sourceKind: 'home' },
    { id: 'a3', name: 'skill-creator', description: 'Outra cópia', providers: ['claude'], sourceKind: 'plugin' },
    { id: 'a4', name: 'skill-creator', description: 'Codex', providers: ['codex'], sourceKind: 'bundled' },
    { id: 'a5', name: 'com espaço', description: 'x', providers: ['claude'] },
    { id: 'a6', name: '', providers: ['claude'] },
    { id: 'a7', name: 'sem-provedor', providers: [] },
    { id: 'a8', name: 'longa', description: 'x'.repeat(500), providers: ['codex'] },
  ],
}

test('skills: só nome, descrição e provedores, sem repetições nem nomes inválidos', () => {
  const skills = normalizeSkills(raw)
  assert.deepEqual(
    skills.map((s) => s.name),
    ['longa', 'openspec-explore', 'skill-creator'],
  )
  for (const s of skills) assert.deepEqual(Object.keys(s).sort(), ['description', 'name', 'providers'])
  assert.equal(skills[1].description, 'Explora ideias')
  assert.deepEqual(skills[2].providers, ['claude', 'codex'])
  assert.equal(skills[2].description, 'Cria skills')
  assert.ok(skills[0].description.length <= 200)
  assert.ok(!JSON.stringify(skills).includes('Users'))
  assert.deepEqual(normalizeSkills(null), [])
  assert.deepEqual(normalizeSkills({ skills: 'x' }), [])
})

test('skills: uma leitura do Orca por minuto e última lista boa após falha', async () => {
  let clock = 0,
    calls = 0,
    fail = false
  const reader = new SkillReader(async (args) => {
    calls++
    assert.deepEqual(args, ['skills', 'installed'])
    await new Promise((r) => setTimeout(r, 5))
    if (fail) throw Error('Orca fora do ar')
    return raw
  }, () => clock)
  const [a, b] = await Promise.all([reader.read(), reader.read()])
  assert.equal(calls, 1)
  assert.equal(a, b)
  clock = 59_000
  await reader.read()
  assert.equal(calls, 1)
  clock = 61_000
  fail = true
  const after = await reader.read()
  assert.equal(calls, 2)
  assert.equal(after.error, 'Orca fora do ar')
  assert.deepEqual(after.skills.map((s) => s.name), a.skills.map((s) => s.name))
})

test('sugestões: provedor, alias do Antigravity, prefixo do Codex e ordem', async () => {
  const { skillQuery, suggest, invokePrefix } = await import('../src/skills.ts')
  const list = normalizeSkills({
    skills: [
      { name: 'openspec-explore', providers: ['agent-skills', 'claude'] },
      { name: 'skill-creator', providers: ['claude', 'codex'] },
      { name: 'develop', providers: ['claude'] },
      { name: 'Option', providers: ['claude'] },
      { name: 'only-codex', providers: ['codex'] },
      { name: 'copilot-tips', providers: ['copilot'] },
    ],
  })
  const names = (provider: string, q: string, limit?: number) => suggest(list, provider, q, limit).map((s) => s.name)
  // "contém" sem diferenciar maiúsculas; quem começa pelo texto vem primeiro
  assert.deepEqual(names('claude', 'op'), ['openspec-explore', 'Option', 'develop'])
  assert.deepEqual(names('claude', 'op', 2), ['openspec-explore', 'Option'])
  assert.deepEqual(names('codex', ''), ['only-codex', 'skill-creator'])
  assert.deepEqual(names('antigravity', ''), ['openspec-explore'])
  assert.deepEqual(names('copilot', ''), ['copilot-tips'])
  assert.deepEqual(names('desconhecido', ''), [])
  assert.equal(invokePrefix('codex'), '$')
  assert.equal(invokePrefix('claude'), '/')
  assert.equal(invokePrefix('antigravity'), '/')
  const chat = (provider: string) => ({ kind: 'chat', provider })
  assert.equal(skillQuery('/op', chat('claude')), 'op')
  assert.equal(skillQuery('/', chat('claude')), '')
  assert.equal(skillQuery('/op ', chat('claude')), null)
  assert.equal(skillQuery('oi /op', chat('claude')), null)
  assert.equal(skillQuery('$sk', chat('claude')), null)
  assert.equal(skillQuery('$sk', chat('codex')), 'sk')
  assert.equal(skillQuery('/sk', chat('codex')), 'sk')
  assert.equal(skillQuery('/op', { kind: 'terminal', provider: 'claude' }), null)
})
