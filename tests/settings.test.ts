import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DEFAULT_AVATAR } from '../server/avatar.ts'
import { SettingsStore } from '../server/settings.ts'

const fresh = () => new SettingsStore(path.join(mkdtempSync(path.join(tmpdir(), 'orca-office-')), 'data'))

test('personagem: arquivo sem avatar usa o padrão', () => {
  const store = fresh()
  assert.deepEqual(store.get().avatar, DEFAULT_AVATAR)
})

test('personagem: gravar mantém o idioma e sobrevive a um novo processo', () => {
  const store = fresh()
  store.setLanguage('en')
  const look = structuredClone(DEFAULT_AVATAR)
  look.options.glasses = 'round'
  look.colors.hair = '#B04A7A'
  const saved = store.setAvatar(look)!
  assert.equal(saved.colors.hair, '#b04a7a')
  const again = new SettingsStore(path.dirname(store.file)).get()
  assert.equal(again.language, 'en')
  assert.equal(again.avatar.options.glasses, 'round')
  store.setLanguage('pt-BR')
  assert.equal(new SettingsStore(path.dirname(store.file)).get().avatar.options.glasses, 'round')
})

test('personagem inválido não muda o arquivo', () => {
  const store = fresh()
  store.setAvatar(DEFAULT_AVATAR)
  const before = readFileSync(store.file, 'utf8')
  assert.equal(store.setAvatar({ ...DEFAULT_AVATAR, options: { ...DEFAULT_AVATAR.options, hat: 'mascot-head' } }), null)
  assert.equal(store.setAvatar('x'), null)
  assert.equal(readFileSync(store.file, 'utf8'), before)
})

test('arquivo com peça que saiu do catálogo: só ela volta ao padrão', () => {
  const store = fresh()
  store.setLanguage('en')
  const raw = JSON.parse(readFileSync(store.file, 'utf8'))
  raw.avatar.options.watch = 'old-watch'
  raw.avatar.options.glasses = 'sun'
  writeFileSync(store.file, JSON.stringify(raw))
  const got = new SettingsStore(path.dirname(store.file)).get()
  assert.equal(got.language, 'en')
  assert.equal(got.avatar.options.watch, DEFAULT_AVATAR.options.watch)
  assert.equal(got.avatar.options.glasses, 'sun')
})
