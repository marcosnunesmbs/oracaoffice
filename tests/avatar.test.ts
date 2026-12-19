import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { MODELS, catalog, normalizeAvatar, preset, type Model } from '../server/avatar.ts'
import { models } from '../server/people-catalog.ts'
import { build, disposePerson, persona, variation } from '../src/characters.ts'
import { BONES, animate } from '../src/motion.ts'
import { catalogs } from '../src/i18n/index.ts'

const asset = (key: Model) => import('../assets/polyfork-people/' + models[key].file + '.mjs')

test('todas as bases e variações têm dados válidos e independentes', () => {
  for (const model of MODELS) {
    for (const a of [preset(model), variation(model, () => 0.32)]) assert.deepEqual(normalizeAvatar(a), a)
    const a = preset(model)
    a.colors.skin = '#AABBCC'
    assert.equal(normalizeAvatar(a)!.colors.skin, '#aabbcc')
    assert.notEqual(preset(model).colors.skin, a.colors.skin)
  }
})

test('agentes mantêm a identidade, variam dentro das seis bases e não levam pá para o escritório', () => {
  const seen = new Set()
  for (let i = 0; i < 200; i++) {
    const a = persona('office-' + i)
    assert.deepEqual(a, persona('office-' + i))
    assert.deepEqual(normalizeAvatar(a), a)
    assert.notEqual(a.options.spade, 'held')
    seen.add(a.model)
  }
  assert.deepEqual(seen, new Set(MODELS))
})

test('servidor recusa modelo, cor, faixa, acessório ou parâmetro indevido', () => {
  const a = preset('casual')
  for (const model of ['horse', 'toString', null]) assert.equal(normalizeAvatar({ ...a, model }), null)
  for (const option of [{ build: 1.01 }, { height: NaN }, { grip: 'up' }, { spade: 'held' }, { wear: {} }, { height: undefined }])
    assert.equal(normalizeAvatar({ ...a, options: { ...a.options, ...option } }), null)
  for (const colors of [{}, { ...a.colors, hair: 'red' }, { ...a.colors, vest: '#112233' }])
    assert.equal(normalizeAvatar({ ...a, colors }), null)
  assert.equal(normalizeAvatar(null), null)
})

test('configuração antiga conserva pele, cabelo, roupa e acessórios compatíveis só na leitura', () => {
  const old = { figure: 'feminine', colors: { skin: '#775544', hair: '#112233', coat: '#204060' }, wear: { eyes: 'wayfarers', wrist: 'wristwatch' } }
  assert.equal(normalizeAvatar(old), null)
  const a = normalizeAvatar(old, true)!
  assert.equal(a.model, 'blazer')
  assert.equal(a.options.glasses, 'sun')
  assert.equal(a.options.watch, 'analog')
  assert.equal(a.colors.blazer, '#204060')
  assert.equal(a.colors.skin, '#775544')
  assert.equal(a.colors.hair, '#112233')
  assert.deepEqual(normalizeAvatar(a), a)
})

test('catálogo acompanha os parâmetros reais dos seis módulos e tem tradução', async () => {
  for (const model of MODELS) {
    const m = await asset(model)
    const { colors, ranges, choices } = catalog(model)
    for (const key of Object.keys(m.palette)) assert.equal(parseInt(colors[key].slice(1), 16), m.palette[key])
    for (const key of Object.keys(m.params)) {
      const p = m.params[key]
      if (p.type === 'range') assert.deepEqual(ranges[key], [p.min, p.max, p.default])
      if (p.type === 'choice') assert.deepEqual(new Set(choices[key]), new Set(p.options))
    }
    const keys = ['model.' + model, ...Object.keys(colors).map(c => 'color.' + c),
      ...Object.keys(ranges), ...Object.keys(choices), ...Object.values(choices).flat().map(v => 'value.' + v)]
    for (const key of keys) assert.ok('avatar.' + key in catalogs.en, key)
  }
})

test('as seis bases usam o mesmo esqueleto, com pés no chão após levantar', async () => {
  const makers = Object.fromEntries(await Promise.all(MODELS.map(async k => [k, (await asset(k)).createAsset])))
  for (const key of MODELS) {
    const a = preset(key)
    if ('spade' in a.options) a.options.spade = 'none'
    a.options.glasses = 'round'
    a.options.watch = 'digital'
    const g = build(makers, a)
    const b = Object.fromEntries(BONES.map(n => [n, g.getObjectByName(n)!]))
    for (const n of BONES) assert.ok(b[n], key + ':' + n)
    assert.equal(g.getObjectByName('glasses')!.parent, b.Head)
    assert.equal(g.getObjectByName('watch')!.parent, b.LeftHand)
    const standing = b.Hips.position.y
    for (const sit of [1, 0]) {
      animate(b, { sit, low: 0, walk: 0 }, sit ? 'type' : 'watch', 0, 1, 0, null)
      assert.equal(b.Hips.position.y, sit ? 0.52 : standing)
      for (const side of ['Left', 'Right']) {
        const wrist = b[side + 'Hand'].getWorldPosition(new THREE.Vector3())
        const arm = b[side + 'Arm'].getWorldPosition(new THREE.Vector3())
        if (sit) {
          assert.ok(Math.abs(wrist.x) < 0.19 && wrist.z > 0.35, key + ': wrists over desk')
          assert.ok(wrist.y > 0.77 && wrist.y < 0.9, key + ': wrist height')
        } else assert.ok(wrist.y < arm.y - 0.35, key + ': arms at rest')
      }
      g.updateMatrixWorld()
      g.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    const bounds = new THREE.Box3().setFromObject(g.getObjectByName('body')!, true)
    assert.ok(Math.abs(bounds.min.y) < 0.01, key + ': ' + bounds.min.y)
    disposePerson(g)
  }
})
