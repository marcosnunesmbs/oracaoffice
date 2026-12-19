import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogs, describeError, locale, translate } from '../src/i18n/index.ts'

const marks = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

test('catálogos pt-BR e en têm as mesmas chaves e os mesmos marcadores', () => {
  const pt = catalogs['pt-BR'] as Record<string, string>,
    en = catalogs.en as Record<string, string>
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort())
  for (const k of Object.keys(pt)) {
    assert.ok(pt[k].trim() && en[k].trim(), 'texto vazio em ' + k)
    assert.equal(marks(en[k]), marks(pt[k]), 'marcadores diferentes em ' + k)
  }
})

test('tradução: interpolação, plural e locale', () => {
  assert.equal(translate('pt-BR', 'hud.ready'), 'Terminei aqui')
  assert.equal(translate('en', 'hud.ready'), "I'm done")
  assert.equal(translate('en', 'directory.projects'), 'PROJECTS')
  assert.equal(translate('pt-BR', 'hud.agentCount', { n: 1 }), '1 agente')
  assert.equal(translate('pt-BR', 'hud.agentCount', { n: 3 }), '3 agentes')
  assert.equal(translate('en', 'hud.agentCount', { n: 1 }), '1 agent')
  assert.equal(translate('en', 'hud.agentCount', { n: 2 }), '2 agents')
  assert.equal(translate('en', 'station.using', { tool: 'Bash' }), 'Using Bash…')
  assert.equal(locale('en'), 'en-US')
  assert.equal(locale('pt-BR'), 'pt-BR')
})

test('erros do serviço: códigos conhecidos traduzidos, desconhecidos repassados', () => {
  assert.equal(describeError('en', 'stale_inventory'), 'Inventory is out of date. Wait for the reconnection.')
  assert.equal(describeError('pt-BR', 'rate_limited:30'), 'Muitas tentativas. Aguarde 30 s.')
  assert.equal(describeError('en', 'rate_limited:7'), 'Too many attempts. Wait 7 s.')
  assert.equal(describeError('en', 'something_from_orca'), 'something_from_orca')
  assert.equal(describeError('en', 'Workspace not found: abc'), 'Workspace not found: abc')
})
