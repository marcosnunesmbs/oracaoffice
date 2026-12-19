import test from 'node:test'
import assert from 'node:assert/strict'
import { escReleasesLock, pointerNdc, TAP_TURN, turnedBy } from '../src/aim.ts'

test('o raio sai do ponteiro, ou do centro da vista com o mouse capturado', () => {
  assert.deepEqual(pointerNdc(0, 0, 800, 600, false), [-1, 1])
  assert.deepEqual(pointerNdc(800, 600, 800, 600, false), [1, -1])
  assert.deepEqual(pointerNdc(200, 450, 800, 600, false), [-0.5, -0.5])
  // capturado: o ponteiro não importa
  assert.deepEqual(pointerNdc(0, 0, 800, 600, true), [0, 0])
  assert.deepEqual(pointerNdc(733, 12, 800, 600, true), [0, 0])
})

test('com o mouse capturado, clique é um giro do olhar menor que 2°', () => {
  const a = { yaw: 0.3, pitch: -0.2 }
  assert.equal(turnedBy(a, a), 0)
  assert.ok(turnedBy(a, { yaw: 0.31, pitch: -0.2 }) < TAP_TURN)
  assert.ok(turnedBy(a, { yaw: 0.3 + (3 * Math.PI) / 180, pitch: -0.2 }) > TAP_TURN)
  assert.ok(turnedBy(a, { yaw: 0.3, pitch: -0.2 + (3 * Math.PI) / 180 }) > TAP_TURN)
  // a volta completa é o mesmo olhar
  assert.ok(turnedBy(a, { yaw: 0.3 + 2 * Math.PI, pitch: -0.2 }) < 1e-6)
})

test('o Esc que solta o mouse não fecha mais nada', () => {
  assert.equal(escReleasesLock(1000, true, -Infinity), true)
  assert.equal(escReleasesLock(1000, false, 900), true)
  assert.equal(escReleasesLock(1000, false, 500), false)
  assert.equal(escReleasesLock(1000, false, -Infinity), false)
})
