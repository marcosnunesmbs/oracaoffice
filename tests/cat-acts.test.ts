import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { CAT_ACTS, CAT_SPECS, catRig, playCatAct, window01 } from '../src/cat-acts.ts'
import { CAT_MODELS } from '../src/world.ts'
import { ptBR } from '../src/i18n/pt-BR.ts'
import { en } from '../src/i18n/en.ts'

const BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Jaw', 'LeftEar', 'RightEar', 'Tail', 'TailTip']
  .concat(...['Left', 'Right'].map((s) => ['FrontUpLeg', 'FrontElbow', 'FrontLeg', 'HindUpLeg', 'HindLeg', 'HindHock'].map((b) => s + b)))
function cat() {
  const root = new THREE.Object3D()
  for (const name of BONES) {
    const b = new THREE.Object3D()
    b.name = name
    b.position.set(0.01, 0.2, 0.03)
    b.quaternion.setFromEuler(new THREE.Euler(0.1, -0.2, 0.05))
    root.add(b)
  }
  return root
}
const snapshot = (root: THREE.Object3D) => root.children.map((b) => [...b.position.toArray(), ...b.quaternion.toArray()])

test('cada gato tem duas ações diferentes, com fala nos dois idiomas', () => {
  for (const model of CAT_MODELS) {
    const [a, b] = CAT_ACTS[model]
    assert.notEqual(a, b, model)
    for (const act of [a, b]) {
      assert.ok(CAT_SPECS[act], act)
      assert.ok((ptBR as Record<string, string>)['cat.say.' + act], 'pt-BR sem fala para ' + act)
      assert.ok((en as Record<string, string>)['cat.say.' + act], 'en sem fala para ' + act)
    }
    assert.ok((ptBR as Record<string, string>)['cat.name.' + model], 'pt-BR sem nome para ' + model)
  }
})

test('as ações entram e saem suavemente e não acumulam nos ossos', () => {
  assert.equal(window01(0, 0, 3), 0)
  assert.equal(window01(3, 0, 3), 0)
  assert.equal(window01(1.5, 0, 3), 1)
  for (const act of Object.keys(CAT_SPECS) as (keyof typeof CAT_SPECS)[]) {
    const root = cat()
    const rig = catRig(root)
    const rest = snapshot(root)
    for (let t = 0; t <= CAT_SPECS[act].duration; t += 0.1) {
      rig.reset()
      const move = playCatAct(rig, act, t)
      for (const v of [...snapshot(root).flat(), move.roll ?? 0, move.spin ?? 0, ...(move.around ?? [])])
        assert.ok(Number.isFinite(v), `${act} gerou valor inválido em t=${t.toFixed(1)}`)
    }
    rig.reset()
    snapshot(root).flat().forEach((v, i) => assert.ok(Math.abs(v - rest.flat()[i]) < 1e-6, `${act} deixou o osso fora do lugar`))
    // at the end the cat is back to its clip pose
    rig.reset()
    playCatAct(rig, act, CAT_SPECS[act].duration)
    snapshot(root).flat().forEach((v, i) => assert.ok(Math.abs(v - rest.flat()[i]) < 1e-6, `${act} não terminou na pose do clipe`))
  }
})
