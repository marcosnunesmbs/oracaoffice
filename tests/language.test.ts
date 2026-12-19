import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { matchLanguage, resolveLanguage } from '../server/language.ts'
import { SettingsStore } from '../server/settings.ts'
import { uiLanguageOf } from '../server/theme.ts'

test('idioma efetivo: escolha fixa, depois Orca, depois máquina, senão inglês', () => {
  const eff = (choice: Parameters<typeof resolveLanguage>[0], ui: unknown, machine: unknown) =>
    resolveLanguage(choice, ui, machine).effective
  assert.equal(eff('auto', 'pt-BR', 'en-US'), 'pt-BR')
  assert.equal(eff('auto', 'pt', 'en-US'), 'pt-BR')
  assert.equal(eff('auto', 'en-US', 'pt-BR'), 'en')
  assert.equal(eff('auto', 'system', 'pt-BR'), 'pt-BR')
  assert.equal(eff('auto', 'system', 'fr-FR'), 'en')
  assert.equal(eff('auto', 'es', 'pt-BR'), 'en')
  assert.equal(eff('auto', undefined, 'pt-BR'), 'pt-BR')
  assert.equal(eff('auto', undefined, undefined), 'en')
  assert.equal(eff('en', 'pt-BR', 'pt-BR'), 'en')
  assert.equal(eff('pt-BR', 'en', 'en-US'), 'pt-BR')
  const s = resolveLanguage('en', 'system', 'pt-BR')
  assert.deepEqual(s, { effective: 'en', choice: 'en', orca: 'pt-BR' })
  assert.equal(matchLanguage('PT_br'), 'pt-BR')
  assert.equal(matchLanguage('english'), null)
})

test('uiLanguage ausente nas configurações do Orca é tratado como ausente', () => {
  assert.equal(uiLanguageOf({}), undefined)
  assert.equal(uiLanguageOf({ uiLanguage: '' }), undefined)
  assert.equal(uiLanguageOf({ uiLanguage: 42 }), undefined)
  assert.equal(uiLanguageOf({ uiLanguage: 'system' }), 'system')
})

test('configuração do escritório: padrão, arquivo inválido, gravação e valor recusado', () => {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'orca-office-')), 'data')
  const store = new SettingsStore(dir)
  assert.deepEqual(store.get(), { language: 'auto' })
  assert.equal(existsSync(store.file), false, 'nada é criado antes da primeira gravação')
  assert.equal(store.setLanguage('en'), true)
  assert.deepEqual(new SettingsStore(dir).get(), { language: 'en' })
  assert.equal(store.setLanguage('fr'), false)
  assert.equal(store.setLanguage(null), false)
  assert.deepEqual(JSON.parse(readFileSync(store.file, 'utf8')), { language: 'en' })
  writeFileSync(store.file, '{ quebrado')
  assert.deepEqual(new SettingsStore(dir).get(), { language: 'auto' })
  writeFileSync(store.file, JSON.stringify({ language: 'xx' }))
  assert.deepEqual(new SettingsStore(dir).get(), { language: 'auto' })
})
