import test from 'node:test'
import assert from 'node:assert/strict'
import type { Packet } from '../server/feed.ts'
import { allocate } from '../src/data.ts'
import { POD, buildWorld, deskRow, seatFace, seatPos, seatToward } from '../src/world.ts'
import { Life, routeTo, seen, stepPerson, vantage, type Member, type Mode } from '../src/life.ts'
import { gaze } from '../src/motion.ts'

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

test('em primeira pessoa o usuário não atravessa mesas, divisórias nem paredes', () => {
  const { world } = office(9, 1)
  const nav = new Life(world).nav
  const walk = (from: [number, number], dir: [number, number], metres: number) => {
    let at = nav.snap(from)
    const trail = [at]
    for (let i = 0; i < metres / 0.05; i++) trail.push((at = stepPerson(nav, at, [dir[0] * 0.05, dir[1] * 0.05])))
    return trail
  }
  const r = world.rooms[0]
  const c = deskRow(r, 0)
  // do corredor central em direção à mesa: para antes dela
  const toDesk = walk([r.x, r.front - r.dir * 0.5], [0, r.dir], 5)
  for (const [x, z] of [...toDesk, ...walk([r.x + 0.3, 0], [0.3, r.dir], 6)])
    assert.ok(!(Math.abs(x - r.x) < 1.62 && Math.abs(z - c) < 0.8), `entrou na mesa em ${x},${z}`)
  assert.ok(Math.abs(toDesk.at(-1)![1] - r.front) > 0.3, 'nem chegou perto da mesa')
  // corredor lateral do pod em direção à divisória: para antes dela
  const wall = r.x + POD / 2
  const aisle = nav.snap([r.x + 2.1, c])
  assert.ok(aisle[0] > r.x + 1.62, 'o corredor lateral do pod não tem lugar livre')
  const side = walk(aisle, [1, 0], 2)
  assert.ok(side.at(-1)![0] < wall - 0.06, 'atravessou a divisória')
  // na diagonal contra a divisória, desliza ao longo dela
  const slide = walk(aisle, [Math.SQRT1_2, r.dir * Math.SQRT1_2], 1)
  assert.ok(slide.at(-1)![0] < wall - 0.06)
  assert.ok(Math.abs(slide.at(-1)![1] - c) > 0.5, 'não deslizou ao longo da divisória')
  // não sai do escritório por nenhum lado
  const [x0, z0, x1, z1] = world.bounds
  for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    const [x, z] = walk([r.x, 0], dir, 80).at(-1)!
    assert.ok(x > x0 && x < x1 && z > z0 && z < z1, `saiu pelos limites indo ${dir}`)
  }
})

test('o teletransporte chega num ponto livre de onde o agente é visível', () => {
  const { world, members } = office(9, 3)
  const nav = new Life(world).nav
  const check = (target: [number, number], face: number, label: string, far = 2.5) => {
    const p = vantage(nav, world.tall, target, face)
    assert.ok(nav.free(...p), label + ': ponto bloqueado')
    assert.ok(seen(world.tall, p, target), label + ': sem visão do alvo')
    const d = Math.hypot(p[0] - target[0], p[1] - target[1])
    assert.ok(d >= 0.9 && d <= far, `${label}: a ${d.toFixed(2)} m`)
    return p
  }
  for (const m of members(() => 'desk')) {
    const p = check([m.desk.x, m.desk.z], m.desk.face, 'mesa ' + m.id)
    // de onde o agente sentado consegue virar a cabeça para o usuário (±100°)
    const rel = Math.atan2(p[0] - m.desk.x, p[1] - m.desk.z) - m.desk.face
    assert.ok(Math.abs(Math.atan2(Math.sin(rel), Math.cos(rel))) <= (100 * Math.PI) / 180, 'mesa ' + m.id + ': atrás do agente')
  }
  for (const island of world.islands) for (const s of island.spots) check([s.x, s.z], s.face, 'ilha ' + s.id)
  // alvo encostado em móveis altos: ainda acha um ponto livre e visível
  const locker = world.tall.find((r) => r[0] < world.bounds[0] + 1)!
  check([locker[2] + 0.25, (locker[1] + locker[3]) / 2], -Math.PI / 2, 'armários', 3)
  // não cai em cima de outra pessoa
  const m = members(() => 'desk')[0]
  const first = vantage(nav, world.tall, [m.desk.x, m.desk.z], m.desk.face)
  const moved = vantage(nav, world.tall, [m.desk.x, m.desk.z], m.desk.face, 1.4, [first])
  assert.ok(Math.hypot(moved[0] - first[0], moved[1] - first[1]) > 0.75, 'caiu em cima de outra pessoa')
  // a visão é barrada por um móvel alto, não por uma mesa
  const [a, b, c, d] = locker
  assert.equal(seen(world.tall, [a - 0.5, (b + d) / 2], [c + 0.5, (b + d) / 2]), false)
  const r = world.rooms[0]
  assert.equal(seen(world.tall, [r.x, r.front], [r.x, deskRow(r, 0) + r.dir * 1.2]), true)
})

test('o agente vira a cabeça e o tronco para o usuário, dentro dos limites', () => {
  const deg = Math.PI / 180
  const body = { x: 0, z: 0, face: 0, head: 1.1 }
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
  // de frente, na mesma altura: olha reto
  let g = gaze(body, [0, 1.1, 1.4])!
  assert.ok(near(g.yaw, 0) && near(g.spine, 0) && near(g.pitch, 0))
  // usuário de pé, ao lado (90°): cabeça 70°, tronco 20°, olha para cima
  g = gaze(body, [1.4, 1.6, 0])!
  assert.ok(near(g.yaw, 70 * deg) && near(g.spine, 20 * deg), JSON.stringify(g))
  assert.ok(g.pitch > 0 && g.pitch <= 25 * deg)
  // do outro lado, o sinal inverte; inclinação limitada mesmo muito perto
  g = gaze(body, [-0.3, 1.6, 0.05])!
  assert.ok(g.yaw < 0 && g.spine < 0 && near(g.pitch, 25 * deg))
  // corpo virado: o ângulo é relativo à frente do corpo
  g = gaze({ ...body, face: Math.PI / 2 }, [1.4, 1.1, 0])!
  assert.ok(near(g.yaw, 0))
  // atrás (mais de 100°) ou longe (mais de 4 m): não reage
  assert.equal(gaze(body, [0.3, 1.6, -1.4]), null)
  assert.equal(gaze(body, [0, 1.6, 4.2]), null)
  assert.ok(gaze(body, [0, 1.6, 3.9]))
})

test('mudar atividade na mesma mesa não faz o agente levantar nem dar volta na cadeira', () => {
  const { world, members } = office(1, 2)
  const life = new Life(world, seeded(11))
  const base = members(() => 'desk')[0]
  const atDesk: [number, number] = [base.desk.x, base.desk.z]
  const slightlyOff: [number, number] = [base.desk.x + 0.03, base.desk.z - 0.03]

  const sequence: Mode[] = ['desk', 'wait', 'ask', 'desk']
  for (const [i, mode] of sequence.entries()) {
    life.update([{ ...base, mode }], i)
    const goal = life.goal(base.id)!
    assert.deepEqual(routeTo(life.nav, atDesk, goal), [], 'modo ' + mode + ' gerou rota da mesa')
    assert.deepEqual(
      routeTo(life.nav, slightlyOff, goal),
      [],
      'modo ' + mode + ' gerou rota com pequeno deslocamento',
    )
  }

  // No meio do caminho entre approach e a mesa: vai direto para a mesa sem recuar até approach.
  const mid: [number, number] = [
    (base.desk.approach[0] + base.desk.x) / 2,
    (base.desk.approach[1] + base.desk.z) / 2,
  ]
  const deskGoal = life.goal(base.id)!
  assert.deepEqual(routeTo(life.nav, mid, deskGoal), [atDesk])

  // Vindo de longe (ilha de lazer): passa por approach antes de sentar na mesa.
  const spot = world.islands[0].spots[0]
  const away = routeTo(life.nav, [spot.x, spot.z], deskGoal)
  assert.ok(away.length >= 2, 'rota de longe deve incluir approach e destino')
  assert.deepEqual(away.at(-2), base.desk.approach)
  assert.deepEqual(away.at(-1), atDesk)
})
