import test from 'node:test'
import assert from 'node:assert/strict'
import { historyView, revealWorktree } from '../server/history.ts'

const msg = (role: string, text: string) => ({ kind: 'message', role, text })
const tool = (name: string, state: string) => ({ kind: 'tool', name, state, input: { command: 'rm -rf /segredo' } })

test('histórico: mensagens de um turno longo, estado e ferramenta em uso', () => {
  const entries = [
    msg('user', 'roda os testes'),
    ...Array.from({ length: 30 }, () => tool('Bash', 'completed')),
    msg('assistant', 'metade feita'),
    ...Array.from({ length: 30 }, () => tool('Read', 'completed')),
    msg('assistant', 'quase lá'),
    tool('Bash', 'running'),
  ]
  const view = historyView({ state: 'working', limited: true, entries })
  assert.deepEqual(view.messages.map((m) => m.text), ['roda os testes', 'metade feita', 'quase lá'])
  assert.equal(view.working, true)
  assert.equal(view.limited, true)
  assert.equal(view.tool, 'Bash')
  assert.ok(!JSON.stringify(view).includes('segredo'))
  assert.deepEqual(Object.keys(view).sort(), ['limited', 'messages', 'tool', 'working'])
})

test('histórico: sem ferramenta quando o turno acabou, a última já terminou ou o nome é inválido', () => {
  const done = historyView({ state: 'done', entries: [msg('user', 'a'), tool('Bash', 'running')] })
  assert.equal(done.working, false)
  assert.equal(done.tool, '')
  assert.equal(historyView({ state: 'working', entries: [tool('Bash', 'running'), tool('Read', 'completed')] }).tool, '')
  assert.equal(historyView({ state: 'working', entries: [tool('nome com espaço', 'running')] }).tool, '')
  assert.equal(historyView({ entries: [msg('assistant', 'x')] }).working, false)
  assert.deepEqual(historyView(null), { messages: [], limited: false, working: false, tool: '' })
})

test('abrir no Orca: worktree a partir do agent show', () => {
  assert.equal(
    revealWorktree({ places: [{ paneKey: 'x:y', worktreeId: 'repo::E:\\projects\\app' }] }),
    'repo::E:\\projects\\app',
  )
  assert.equal(revealWorktree({ places: [{}, { worktreeId: 'r2::/tmp/w' }] }), 'r2::/tmp/w')
  assert.equal(revealWorktree({ places: [{ worktreeId: 'a\nb' }] }), '')
  assert.equal(revealWorktree({ places: [] }), '')
  assert.equal(revealWorktree(null), '')
})
