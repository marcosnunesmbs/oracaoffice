import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { MODELS, MODEL_GROUPS, catalog, normalizeAvatar, preset, type Model } from '../server/avatar.ts'
import { models } from '../server/people-catalog.ts'
import { AGENT_MODELS, build, disposePerson, persona, variation } from '../src/characters.ts'
import { BONES, animate } from '../src/motion.ts'
import { catalogs } from '../src/i18n/index.ts'

const asset = (key: Model) => import('../assets/polyfork-people/' + models[key].file + '.mjs')

test('todas as bases e variações têm dados válidos e independentes', () => {
  for (const model of MODELS) {
    for (const a of [preset(model), variation(model, () => 0.32)]) assert.deepEqual(normalizeAvatar(a), a)
    const a = preset(model)
    const part = 'skin' in a.colors ? 'skin' : Object.keys(a.colors)[0]
    a.colors[part] = '#AABBCC'
    assert.equal(normalizeAvatar(a)!.colors[part], '#aabbcc')
    assert.notEqual(preset(model).colors[part], a.colors[part])
  }
})

test('agentes mantêm a identidade, variam entre os modelos de agente e não levam pá nem armas para o escritório', async () => {
  const seen = new Set()
  for (let i = 0; i < 600; i++) {
    const a = persona('office-' + i)
    assert.deepEqual(a, persona('office-' + i))
    assert.deepEqual(normalizeAvatar(a), a)
    assert.notEqual(a.options.spade, 'held')
    for (const k of ['held', 'offhand']) if (k in a.options) assert.equal(a.options[k], 'none')
    seen.add(a.model)
  }
  // fixed weapons stay out of agents' hands too
  const makers = Object.fromEntries(await Promise.all((['hoplite', 'cavalry'] as Model[]).map(async k => [k, (await asset(k)).createAsset])))
  for (const model of ['hoplite', 'cavalry'] as Model[]) {
    const g = build(makers, preset(model), { unarmed: true })
    assert.ok(!g.getObjectByName('attach-righthand') && !g.getObjectByName('attach-lefthand'), model)
    disposePerson(g)
  }
  assert.deepEqual(seen, new Set(AGENT_MODELS))
  // the child-sized models are only for the user's own character
  for (const kid of ['halfling', 'choir'] as Model[]) assert.ok(MODELS.includes(kid) && !seen.has(kid))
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

test('a lista do editor agrupa cada modelo uma única vez', () => {
  const grouped = Object.values(MODEL_GROUPS).flat()
  assert.equal(grouped.length, MODELS.length)
  assert.deepEqual(new Set(grouped), new Set(MODELS))
  for (const group of Object.keys(MODEL_GROUPS)) assert.ok('avatar.group.' + group in catalogs.en, group)
})

// choices the palette overrides anyway, left out of the catalog
const DROPPED: Partial<Record<Model, string[]>> = { cavalry: ['skin', 'hairColour'] }
test('catálogo acompanha os parâmetros reais dos módulos e tem tradução', async () => {
  for (const model of MODELS) {
    const m = await asset(model)
    const { colors, ranges, choices, toggles, rename } = catalog(model)
    const hex = (v: number | string) => typeof v === 'number' ? v : parseInt(String(v).slice(1), 16)
    for (const key of Object.keys(m.palette)) assert.equal(parseInt(colors[key].slice(1), 16), hex(m.palette[key]))
    const office = Object.fromEntries(Object.entries(rename).map(([o, own]) => [own, o]))
    for (const own of Object.keys(m.params)) {
      const p = m.params[own], key = office[own] ?? own
      if (DROPPED[model]?.includes(own)) {
        assert.ok(!(key in choices), model + ':' + key)
        continue
      }
      if (p.type === 'range') assert.deepEqual(ranges[key], [p.min, p.max, p.default])
      if (p.type === 'choice') assert.deepEqual(new Set(choices[key]), new Set(p.options))
      if (p.type === 'toggle') {
        assert.ok(toggles.includes(key), model + ':' + key)
        assert.deepEqual(choices[key], p.default ? ['on', 'off'] : ['off', 'on'])
      }
    }
    const keys = ['model.' + model, ...Object.keys(colors).map(c => 'color.' + c),
      ...Object.keys(ranges), ...Object.keys(choices), ...Object.values(choices).flat().map(v => 'value.' + v)]
    for (const key of keys) assert.ok('avatar.' + key in catalogs.en, key)
  }
})

test('todas as bases usam o mesmo esqueleto, com pés no chão após levantar', async () => {
  const makers = Object.fromEntries(await Promise.all(MODELS.map(async k => [k, (await asset(k)).createAsset])))
  for (const key of MODELS) {
    const a = preset(key)
    if ('spade' in a.options) a.options.spade = 'none'
    for (const k of ['held', 'offhand']) if (k in a.options) a.options[k] = 'none'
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
        // agents type at the desk; arm length and armour width vary by model
        if (sit) {
          if (!AGENT_MODELS.includes(key)) continue
          assert.ok(Math.abs(wrist.x) < 0.26 && wrist.z > 0.35, key + ': wrists over desk')
          assert.ok(wrist.y > 0.74 && wrist.y < 0.95, key + ': wrist height')
        } else if (!(side === 'Right' && b.Hips.userData.carryPose)) assert.ok(wrist.y < arm.y - 0.35 * standing / 0.85, key + ': arms at rest')
      }
      g.updateMatrixWorld()
      g.traverse(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    const bounds = new THREE.Box3().setFromObject(g.getObjectByName('body')!, true)
    assert.ok(Math.abs(bounds.min.y) < 0.01, key + ': ' + bounds.min.y)
    disposePerson(g)
  }
})
