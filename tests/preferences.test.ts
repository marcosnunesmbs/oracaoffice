import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SettingsStore } from '../server/settings.ts'
import { Feed } from '../server/feed.ts'
import { clearPreferences, receivePreferences, save, saved } from '../src/preferences.ts'
import { normalize } from '../server/orca.ts'

function fresh(t: TestContext) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'orca-prefs-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  return new SettingsStore(dir)
}

test('migração importa os padrões uma vez e mantém as escolhas do servidor em outro navegador', t => {
  const store = fresh(t)
  store.setLanguage('en')
  const avatar = store.get().avatar
  avatar.options.glasses = 'sun'
  store.setAvatar(avatar)
  const legacy = {
    hidden: { a: true }, expanded: { b: true }, sidebar: false,
    'station-width': 'L', 'show-city': true, 'city-time-mode': 'night',
    view: 'person', person: { x: 1, z: 2, yaw: 1, pitch: 0, seat: 's1' },
    camera2: { eye: [1, 2, 3], at: [0, 0, 0] }, seats: { b: { agent: 2 } },
    notices: { agent: { text: 'pronto', time: 15 } },
  }
  assert.ok(store.updatePreferences({ import: { ...legacy, obsolete: 42 } }))
  assert.deepEqual(store.get().preferences, legacy)
  assert.ok(store.updatePreferences({ patch: { 'show-city': false, view: 'orbit' } }))
  assert.ok(store.updatePreferences({ read: { id: 'agent', time: 15 } }))
  assert.ok(store.updatePreferences({ import: { ...legacy, hidden: {} } }))
  const persisted = new SettingsStore(path.dirname(store.file)).get()
  assert.deepEqual(persisted.preferences, { ...legacy, 'show-city': false, view: 'orbit', notices: {} })
  assert.equal(persisted.language, 'en')
  assert.equal(persisted.avatar.options.glasses, 'sun')
})

test('atualizações de projetos diferentes se combinam e só mudanças são publicadas', t => {
  const store = fresh(t)
  let count = 0
  const stop = store.subscribe(() => count++)
  for (const id of ['a', 'b'])
    assert.ok(store.updatePreferences({ patch: { hidden: { [id]: true }, expanded: { [id]: true } } }))
  assert.ok(store.updatePreferences({ patch: { hidden: { a: false } } }))
  assert.ok(store.updatePreferences({ patch: { hidden: { a: false } } }))
  assert.equal(count, 4)
  assert.deepEqual(store.get().preferences, { hidden: { a: false, b: true }, expanded: { a: true, b: true } })
  stop()
  store.updatePreferences({ patch: { sidebar: false } })
  assert.equal(count, 4)
})

test('gravação inválida é atômica e a migração ignora somente chaves inválidas', t => {
  const store = fresh(t)
  for (const patch of [
    { view: 'invalid' }, { sidebar: 0 }, { 'station-width': 400 }, { 'city-time-mode': 'noon' },
    { hidden: { a: 'false' } }, { expanded: JSON.parse('{"__proto__":true}') },
    { person: { x: NaN, z: 3, pitch: 0, yaw: 0 } }, { camera2: { eye: [], at: [1, 2, 3] } },
    { notices: {} }, { seats: {} }, { avatar: null },
  ]) assert.equal(store.updatePreferences({ patch: { 'show-city': true, ...patch } }), false)
  assert.equal(store.updatePreferences({ read: { id: 'x' } }), false)
  assert.equal(store.updatePreferences({ import: {}, patch: {} }), false)
  assert.deepEqual(store.get().preferences, {})
  store.updatePreferences({ import: { hidden: { a: true }, seats: { a: { x: 1, y: 1 } }, view: 'old' } })
  assert.deepEqual(store.get().preferences, { hidden: { a: true } })
})

test('um aviso lido não reaparece e uma aba antiga não apaga uma resposta nova', t => {
  const store = fresh(t)
  const base = new Feed().base()
  const inventory = normalize({ repos: [{ id: 'a' }] }, { worktrees: [] }, {
    agents: [{ orcaSessionId: 'agent', worktreeId: 'a', state: 'done' }],
  }, { terminals: [] })
  const notes = [{ id: 'agent', text: 'Resposta' }]
  store.observe({ ...base, at: 100, notes }, inventory)
  assert.deepEqual(store.get().preferences.seats, { a: { agent: 0 } })
  assert.ok(store.updatePreferences({ read: { id: 'agent', time: 100 } }))
  store.observe({ ...base, at: 101 }, inventory)
  assert.deepEqual(store.get().preferences.notices, {})
  store.observe({ ...base, at: 102, notes }, inventory)
  store.updatePreferences({ read: { id: 'agent', time: 100 } })
  store.observe(base, base)
  store.observe({ ...base, at: 103, error: 'unavailable' }, base)
  store.observe({ ...base, at: 104, partial: true }, { ...base, partial: true })
  assert.equal(store.get().preferences.notices?.agent.time, 102)
  assert.deepEqual(store.get().preferences.seats, { a: { agent: 0 } })
  store.observe({ ...base, at: 105 }, base)
  assert.deepEqual(store.get().preferences, { notices: {}, seats: {} })
})

test('uma resposta de gravação atrasada não esconde o aviso recebido pelo fluxo ao vivo', async t => {
  t.after(clearPreferences)
  let finish!: (value: Response) => void
  const response = new Promise<Response>(resolve => { finish = resolve })
  const send = t.mock.method(globalThis, 'fetch', () => response)
  const person = { x: 1, z: 2, yaw: 0, pitch: 0 }
  receivePreferences({ revision: 1, preferences: { person } })
  const pose = saved('person', person)
  pose.x = 10
  assert.equal(saved('person', person).x, 1)
  save('person', pose)
  await Promise.resolve()
  assert.equal(send.mock.callCount(), 1)
  const notices = { agent: { text: 'Tudo pronto', time: 420 } }
  receivePreferences({ revision: 3, preferences: { person: pose, notices } })
  finish(Response.json({ revision: 2, preferences: { person: pose } }))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(saved('notices', {}), notices)
  assert.equal(saved('person', person).x, 10)
})
