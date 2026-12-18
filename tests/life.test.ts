import test from 'node:test'
import assert from 'node:assert/strict'
import type { Packet } from '../server/feed.ts'
import { allocate } from '../src/data.ts'
import { buildWorld, seatFace, seatPos, seatToward } from '../src/world.ts'
import { Life, type Member, type Mode } from '../src/life.ts'

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function office(projects: number, perRoom: number) {
  const snap = {
    projects: Array.from({ length: projects }, (_, i) => ({ id: 'p' + i, name: 'Projeto ' + i })),
    people: Array.from({ length: projects * perRoom }, (_, i) => ({
      id: 'a' + i,
      project: 'p' + (i % projects),
    })),
    screens: [],
  } as unknown as Packet
  const seats = allocate({}, snap.people)
  const world = buildWorld(snap, seats)
  const members = (mode: (i: number) => Mode): Member[] =>
    snap.people.map((p, i) => {
      const room = world.rooms.find((r) => r.id === p.project)!
      const slot = seats[p.project][p.id]
      const [x, , z] = seatPos(room, slot)
      const toward = seatToward(room, slot)
      return {
        id: p.id,
        mode: mode(i),
        desk: { x, z, face: seatFace(room, slot), approach: [x, z - toward * 0.6], block: room.block },
      }
    })
  return { world, members }
}

test('uma ilha de lazer a cada quatro projetos, alternando os tipos', () => {
  const { world } = office(9, 1)
  assert.equal(world.islands.length, 3)
  assert.deepEqual(
    world.islands.map((i) => i.kind),
    ['lounge', 'games', 'cafe'],
  )
  for (const i of world.islands) assert.ok(i.spots.length > 0, i.kind + ' sem lugares')
})

test('toda mesa alcança todos os lugares das ilhas sem atravessar móveis', () => {
  const { world, members } = office(13, 3)
  const life = new Life(world, seeded(1))
  let checked = 0
  for (const m of members(() => 'free'))
    for (const island of world.islands)
      for (const s of island.spots) {
        assert.ok(life.nav.free(...s.approach), 'acesso bloqueado em ' + s.id)
        let at = m.desk.approach
        for (const step of life.nav.path(m.desk.approach, s.approach)) {
          assert.ok(life.nav.clear(at, step), `${m.id} → ${s.id} atravessa um obstáculo`)
          at = step
        }
        checked++
      }
  assert.ok(checked > 500)
})

test('agentes ociosos saem da mesa, trocam de lugar em até 1 min e às vezes conversam', () => {
  const { world, members } = office(8, 3)
  const life = new Life(world, seeded(7))
  const all = members((i) => (i === 0 ? 'desk' : i === 1 ? 'ask' : 'free'))
  const current = new Map<string, string>()
  let chats = 0
  const changes = new Map<string, number[]>()
  for (let t = 0; t <= 600; t += 0.5) {
    life.update(all, t)
    for (const m of all) {
      const g = life.goal(m.id)!
      if (m.mode !== 'free') {
        assert.equal(g.key, 'desk:' + (m.mode === 'ask' ? 'ask' : 'type'))
        continue
      }
      const last = changes.get(m.id)
      if (current.get(m.id) !== g.key) {
        current.set(m.id, g.key)
        ;(last ? last : changes.set(m.id, []).get(m.id)!).push(t)
        if (g.act === 'chat') {
          chats++
          const other = life.goal(g.partner!)!
          assert.equal(other.partner, m.id)
          assert.ok(Math.abs(Math.hypot(other.x - g.x, other.z - g.z) - 0.96) < 1e-6)
        }
      }
    }
  }
  assert.ok(chats > 0, 'nenhuma conversa em 10 min')
  for (const [id, times] of changes) {
    assert.ok(times.length >= 6, id + ' quase não mudou de atividade')
    for (let k = 2; k < times.length; k++)
      assert.ok(times[k] - times[k - 1] <= 61, `${id} ficou ${times[k] - times[k - 1]} s parado`)
  }
  // no two agents claim the same island spot at once
  const spots = all.map((m) => life.goal(m.id)!.spot?.id).filter(Boolean)
  assert.equal(new Set(spots).size, spots.length)
})

test('agente com resposta não lida fica à mesa e só sai um tempo depois de lida', () => {
  const { world, members } = office(1, 2)
  const life = new Life(world, seeded(3))
  let mode: Mode = 'wait'
  const all = () => members((i) => (i === 0 ? mode : 'free'))
  for (let t = 0; t <= 300; t += 0.5) {
    life.update(all(), t)
    assert.equal(life.goal('a0')!.key, 'desk:relax')
  }
  mode = 'free'
  let left = -1
  for (let t = 300; t <= 400 && left < 0; t += 0.5) {
    life.update(all(), t)
    if (!life.goal('a0')!.key.startsWith('desk:')) left = t
  }
  assert.ok(left >= 308 && left <= 321, 'saiu da mesa em ' + left)
})
