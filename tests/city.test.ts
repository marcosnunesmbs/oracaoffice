import test from 'node:test'
import assert from 'node:assert/strict'
import type { Packet } from '../server/feed.ts'
import { buildWorld } from '../src/world.ts'
import { cityEntrance, cityWalkingArea, STREET_LEVEL, streetFloor } from '../src/city-layout.ts'
import { Nav, stepPerson } from '../src/life.ts'
import { skyAt } from '../src/sky-time.ts'
import { buildDistrict, buildingSizes, cityTraffic, isDistrictBuilding, RETRO_CARS } from '../src/district-layout.ts'
import { loopRoute } from '../src/district-scene.tsx'

test('a entrada liga o corredor à calçada e a fachada bloqueia as outras passagens', () => {
  for (const count of [0, 4, 9]) {
    const projects = Array.from({ length: count }, (_, i) => ({ id: String(i), name: String(i) }))
    const world = buildWorld({ projects, people: [], screens: [] } as unknown as Packet, {})
    const { x, z, sidewalk } = cityEntrance(world.bounds)
    const { bounds, obstacles } = cityWalkingArea(world)
    const nav = new Nav(bounds, obstacles)
    assert.ok(nav.clear([x, z + 1], [x, sidewalk]))
    assert.ok(nav.clear([x, sidewalk], [x, z + 1]))
    assert.equal(nav.clear([x + 2, world.bounds[1] + 0.5], [x + 2, sidewalk]), false)
    assert.ok(stepPerson(nav, [x, z + 1], [0, -40])[1] > bounds[1])
    assert.equal(streetFloor(z, z, sidewalk), 0)
    assert.equal(streetFloor(sidewalk, z, sidewalk), STREET_LEVEL)
  }
})

test('o sol nasce às 6h, cruza o centro às 12h e se põe às 18h no horário local', () => {
  const [, noonHeight, noonDepth] = skyAt(new Date(2026, 11, 18, 12)).sun
  for (const [hour, expectedX] of [[6, 1], [12, 0], [18, -1]]) {
    const [x, y] = skyAt(new Date(2026, 11, 18, hour)).sun
    assert.ok(Math.abs(x - expectedX) < 1e-9)
    if (hour !== 12) assert.ok(Math.abs(y) < 1e-9)
  }
  assert.ok(noonHeight > 0 && noonDepth < 0)
  const midnight = skyAt(new Date(2026, 11, 18, 0))
  assert.ok(midnight.sun[1] < 0 && midnight.moon[1] > 0)
  assert.notEqual(midnight.phase, skyAt(new Date(2026, 11, 25, 0)).phase)
})

test('as luzes da rua acendem no crepúsculo e apagam quando o dia clareia', () => {
  const lights = (hour: number) => skyAt(new Date(2026, 11, 18, hour)).streetLights
  assert.equal(lights(12), 0)
  assert.ok(lights(18) > 0 && lights(18) < 1)
  assert.equal(lights(19), 1)
  assert.equal(lights(0), 1)
  assert.ok(lights(6) > 0 && lights(6) < 1)
  assert.equal(lights(7), 0)
})

test('os modos fixos mantêm o céu e as luzes da rua no horário escolhido', () => {
  const morning = new Date(2026, 11, 18, 8)
  const evening = new Date(2026, 11, 25, 20)
  const day = skyAt(morning, 'day')
  const night = skyAt(morning, 'night')
  assert.deepEqual(day, skyAt(evening, 'day'))
  assert.deepEqual(night, skyAt(evening, 'night'))
  assert.equal(day.streetLights, 0)
  assert.equal(night.streetLights, 1)
  assert.ok(day.sun[1] > 0 && night.moon[1] > 0)
  assert.equal(skyAt(morning, 'clock').streetLights, 0)
  assert.equal(skyAt(evening, 'clock').streetLights, 1)
})

test('cada quarteirão tem quatro a oito lotes e a cidade chega ao horizonte', () => {
  const district = buildDistrict([-8, -8.9, 8, 8.9])
  assert.ok(district.blocks.length >= 80)
  assert.ok(district.blocks.every(({ lots }) => lots.length >= 4 && lots.length <= 8))
  assert.deepEqual([...new Set(district.blocks.map(({ lots }) => lots.length))].sort(), [4, 5, 6, 7, 8])
  assert.ok(district.blocks.some(({ lots }) => lots.includes('storybook-ferris-wheel')))
  assert.ok(district.blocks.some(({ lots }) => lots.includes('tokyo-small-shrine-hall')))
  assert.ok(district.streets.some(({ z }) => z < -280))
  const rail = district.models['tokyo-tram-track-tile']
  assert.ok(rail.length > 100)
  assert.ok(rail.every(([, z]) => z === district.avenue))
  assert.ok(rail.slice(1).every(([x], i) => x - rail[i][0] === 4))
})

test('prédios nova-iorquinos dividem quarteirões com Little Tokyo e Storybook Sandbox', () => {
  const { blocks, models } = buildDistrict([-8, -8.9, 8, 8.9])
  const nyc = [
    'auto-repair-garage', 'classical-bank', 'beaux-arts-rail-terminal', 'brick-church',
    'brownstone-row-house', 'corner-shop', 'corner-tenement', 'department-store',
    'street-diner', 'fire-station', 'cast-iron-loft', 'movie-theater', 'office-tower',
    'parking-garage', 'postwar-apartment-slab', 'prewar-apartment-house', 'public-school',
    'art-deco-setback-tower', 'one-storey-shop-row', 'brick-tenement', 'narrow-walk-up',
    'narrow-triangular-limestone-office',
  ]
  for (const name of nyc) {
    assert.ok(models[name]?.length, name)
    assert.ok(blocks.some(({ lots }) =>
      lots.includes(name) && lots.some((lot) => lot.startsWith('tokyo-') || lot.startsWith('storybook-')),
    ), name)
  }
  assert.ok(models['subway-entrance']?.length)
  assert.ok(models.newsstand?.length)
})

test('os prédios detalhados cabem no miolo do quarteirão sem invadir calçadas nem se sobrepor', () => {
  const { models, avenue } = buildDistrict([-8, -8.9, 8, 8.9])
  const boxes: { name: string; x0: number; x1: number; z0: number; z1: number }[] = []
  for (const [name, list] of Object.entries(models)) {
    if (!isDistrictBuilding(name)) continue
    const [w, d] = buildingSizes[name]
    for (const [x, z] of list) {
      const col = Math.round(x / 56)
      const row = Math.floor((z - avenue) / 56)
      const edge = col * 56 - 28
      const north = avenue + row * 56
      const [x0, x1, z0, z1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]
      assert.ok(x0 >= edge + 8 && x1 <= edge + 48, `${name} invadiu calçada lateral`)
      assert.ok(z0 >= north + 8 && z1 <= north + 48, `${name} invadiu calçada frontal`)
      boxes.push({ name, x0, x1, z0, z1 })
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]
      const overlap = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.1
        && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 0.1
      assert.equal(overlap, false, `${a.name} sobrepõe ${b.name}`)
    }
  }
})

test('há postes orientados para a pista ao longo das ruas horizontais e transversais', () => {
  const { models, avenue } = buildDistrict([-8, -8.9, 8, 8.9])
  const lamps = models['street-lamp']
  assert.ok(lamps.length >= 400)
  // Quatro orientações: norte (+PI/2), sul (-PI/2), leste (0) e oeste (PI)
  const yaws = new Set(lamps.map(([, , yaw = 0]) => Math.round(yaw * 100) / 100))
  for (const expected of [0, 1.57, -1.57, 3.14]) assert.ok(yaws.has(expected), String(expected))
  // Sem duplicar os postes que src/city.tsx já coloca na avenida central (|x| < 64)
  assert.equal(
    lamps.some(([x, z]) => Math.abs(x) < 64 && (z === avenue + 6 || z === avenue - 6)),
    false,
  )
})

test('todos os modelos do Retro Cars entram uma vez nas rotas de tráfego', () => {
  const fleets = cityTraffic([-8, -8.9, 8, 8.9])
  const fleet = fleets.flatMap(({ vehicles }) => vehicles)
  assert.deepEqual(fleet.filter((name) => name.startsWith('retro-')).sort(), [...RETRO_CARS].sort())
  assert.ok(fleet.includes('tokyo-city-taxi'))
  assert.ok(fleet.includes('tokyo-kei-van'))
  assert.ok(fleet.includes('tokyo-delivery-moped'))
  for (const { road } of fleets) {
    const route = loopRoute(road)
    assert.ok(route.getPointAt(0).distanceTo(route.getPointAt(1)) < 1e-6)
    assert.ok(route.getPointAt(0).distanceTo(route.getPointAt(0.25)) > 30)
  }
})
