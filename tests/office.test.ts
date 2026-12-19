import test from 'node:test'
import assert from 'node:assert/strict'
import { Feed, empty, reconcile } from '../server/feed.ts'
import { normalize, messageArgs } from '../server/orca.ts'
import {
  allocate,
  applyPacket,
  initial,
  nextStationWidth,
  parseStationWidth,
  pruneNotices,
  STATION_WIDTHS,
  visibleSnapshot,
} from '../src/data.ts'
import { buildWorld, ROOM_TAG_HEIGHT, ROOM_TAG_WIDTH, roomTagMetrics } from '../src/world.ts'

const trees = {
  worktrees: [
    { id: 'a::C:/one', repoId: 'a' },
    { id: 'a::C:/two', repoId: 'a' },
  ],
}
const repos = {
  repos: [
    { id: 'a', displayName: 'Alpha' },
    { id: 'b', displayName: 'Vazia' },
  ],
}
const agents = {
  agents: [
    {
      orcaSessionId: '1',
      worktreeId: 'a::C:/one',
      title: 'Codex',
      agent: 'codex',
      kind: 'chat',
      state: 'working',
    },
    {
      orcaSessionId: '2',
      worktreeId: 'a::C:/two',
      title: 'Codex',
      agent: 'codex',
      kind: 'terminal',
      state: 'done',
      paneKey: 't:p',
    },
  ],
}
const terminals = {
  terminals: [
    { handle: 'screen', worktreeId: 'a::C:/two', tabId: 't', leafId: 'p' },
    { handle: 'shared', worktreeId: 'a::C:/one', tabId: 't', leafId: 'p' },
  ],
}
const data = normalize(repos, trees, agents, terminals)
test('inventário associa pelo workspace e painel e preserva salas vazias', () => {
  assert.equal(data.projects.length, 2)
  assert.equal(data.people.length, 2)
  assert.equal(data.people[0].screen, '')
  assert.equal(data.people[1].screen, 'screen')
  const partial = normalize(
    repos,
    trees,
    { agents: [{ orcaSessionId: '3' }], truncated: true },
    terminals,
  )
  assert.equal(partial.people[0].state, 'unknown')
  assert.equal(partial.partial, true)
})
test('mensagens seguem o destino correto inclusive quando o terminal expira', () => {
  assert.deepEqual(messageArgs(data.people[0], data.screens, 'Olá'), [
    'agent',
    'send',
    'orca_session_id:1',
    'Olá',
  ])
  assert.equal(messageArgs(data.people[1], data.screens, 'Olá')[3], 'screen')
  assert.throws(() => messageArgs(data.people[1], [], 'Olá'))
  assert.throws(() =>
    messageArgs({ ...data.people[1], state: 'sleeping' }, data.screens, 'Olá'),
  )
})
test('fim de turno observado uma vez, pergunta preservada e reconexão silenciosa', () => {
  const end = {
    ...data,
    people: data.people.map((p) => ({
      ...p,
      state: 'done',
      reply: 'Qual caminho?',
    })),
  }
  assert.deepEqual(reconcile(empty, end, false).notes, [])
  assert.deepEqual(reconcile(data, end, true).notes, [
    { id: '1', text: 'Qual caminho?' },
  ])
  assert.deepEqual(reconcile(end, end, true).notes, [])
  assert.deepEqual(reconcile(data, end, false).notes, [])
  assert.equal(
    reconcile(data, { ...end, people: [] }, false).data.people[0].state,
    'unknown',
  )
})
test('assentos persistem com outra ilha e ordem de listagem diferente', () => {
  const people = Array.from({ length: 9 }, (_, i) => ({
    ...data.people[0],
    id: String(i),
  }))
  const original = allocate({}, people.slice(0, 4))
  const expanded = allocate(original, people.slice().reverse())
  const reload = allocate(JSON.parse(JSON.stringify(expanded)), people)
  assert.deepEqual(expanded, reload)
  assert.equal(new Set(Object.values(reload.a)).size, 9)
  for (const p of people.slice(0, 4))
    assert.equal(original.a[p.id], reload.a[p.id])
})
test('dois clientes compartilham um ciclo e recuperam falhas', async () => {
  let calls = 0,
    inFlight = 0,
    max = 0
  const feed = new Feed(async () => {
    calls++
    inFlight++
    max = Math.max(max, inFlight)
    await new Promise((r) => setTimeout(r, 8))
    inFlight--
    if (calls === 2) throw Error('offline')
    return data
  }, 3)
  const errors: string[] = [],
    versions: number[] = []
  let state = initial
  const off = feed.subscribe((p) => {
    state = applyPacket(state, p)
    errors.push(p.error)
    versions.push(p.revision)
  })
  const end = feed.subscribe(() => {})
  while (calls < 4) await new Promise((r) => setTimeout(r, 5))
  off()
  end()
  const count = calls
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(calls, count)
  assert.equal(max, 1)
  assert.ok(errors.includes('offline'))
  assert.equal(state.error, '')
  assert.equal(state.people.length, 2)
  assert.deepEqual(versions, [0, 1, 2, 3])
})

test('avisos de fim de turno persistem até consulta ou retomada', () => {
  const who = (id: string, state: string) => ({
    id, project: 'a', workspace: 'w', provider: 'codex', kind: 'chat', state,
    title: id, screen: '', reply: '', stamp: '', lastSeen: 0, missing: 0,
  })
  const packet = (people: ReturnType<typeof who>[], extra: Partial<typeof initial> = {}) =>
    ({ ...initial, base: false, people, ...extra }) as typeof initial
  // novo aviso entra; um segundo aviso do mesmo agente substitui o primeiro
  let notices = pruneNotices({}, packet([who('x', 'done')], { notes: [{ id: 'x', text: 'um' }] }), packet([who('x', 'done')]), 1)
  assert.deepEqual(notices, { x: { text: 'um', time: 1 } })
  notices = pruneNotices(notices, packet([], { notes: [{ id: 'x', text: 'dois' }] }), packet([who('x', 'done')]), 2)
  assert.deepEqual(notices, { x: { text: 'dois', time: 2 } })
  // sem mudanças devolve o mesmo objeto
  const same = pruneNotices(notices, packet([]), packet([who('x', 'idle')]))
  assert.equal(same, notices)
  // "unknown" mantém; base parcial sem o agente mantém; diff sem o agente mantém
  assert.equal(pruneNotices(notices, packet([]), packet([who('x', 'unknown')])), notices)
  assert.equal(pruneNotices(notices, packet([], { base: true, partial: true }), packet([])), notices)
  assert.equal(pruneNotices(notices, packet([]), packet([])), notices)
  // voltar a trabalhar limpa; base completa sem o agente limpa
  assert.deepEqual(pruneNotices(notices, packet([]), packet([who('x', 'working')])), {})
  assert.deepEqual(pruneNotices(notices, packet([], { base: true }), packet([])), {})
  // agente removido por um diff (sessão encerrada) também limpa
  const removed = { ...initial.removed, people: ['x'] }
  assert.deepEqual(pruneNotices(notices, packet([], { removed }), packet([])), {})
})

test('sessão que some de leituras completas sai após 1 min (chat) ou 5 min (terminal)', () => {
  const gone = { ...data, people: [] }
  const t0 = 1_000_000
  // primeira leitura sem as sessões: ficam como "Sem confirmação" e o prazo começa
  let step = reconcile(data, gone, true, t0 - 2000, t0).data
  assert.deepEqual(step.people.map((p) => [p.id, p.state, p.missing]), [['1', 'unknown', t0], ['2', 'unknown', t0]])
  assert.equal(step.people[0].lastSeen, t0 - 2000)
  // leitura parcial não conta como ausência, nem avança nem reinicia o prazo
  step = reconcile(step, { ...gone, partial: true }, false, t0, t0 + 59_000).data
  assert.equal(step.people[0].missing, t0)
  // chat sai com 1 min; terminal continua
  step = reconcile(step, gone, true, t0, t0 + 60_000).data
  assert.deepEqual(step.people.map((p) => p.id), ['2'])
  step = reconcile(step, gone, true, t0, t0 + 299_999).data
  assert.deepEqual(step.people.map((p) => p.id), ['2'])
  step = reconcile(step, gone, true, t0, t0 + 300_000).data
  assert.deepEqual(step.people, [])
  // se volta à lista antes do prazo, o prazo zera
  const back = reconcile(reconcile(data, gone, true, 0, t0).data, data, true, t0, t0 + 30_000).data
  assert.deepEqual(back.people.map((p) => [p.state, p.missing]), [['working', 0], ['done', 0]])
})

test('ocultar projetos remove salas, agentes e terminais do cenário e restaura ao exibir', () => {
  const projects = Array.from({ length: 5 }, (_, i) => ({ id: 'p' + i, name: 'Projeto ' + i }))
  const people = [
    { ...data.people[0], id: 'a0', project: 'p0' },
    { ...data.people[1], id: 'a1', project: 'p1' },
  ]
  const screens = [
    { ...data.screens[0], id: 's0', project: 'p0' },
    { ...data.screens[0], id: 's1', project: 'p1' },
  ]
  const snap = { ...initial, projects, people, screens }
  const seats = allocate({}, people)

  // Nenhum projeto oculto: devolve a mesma referência.
  assert.equal(visibleSnapshot(snap, {}), snap)

  const fullWorld = buildWorld(snap, seats)
  assert.equal(fullWorld.rooms.length, 5)
  assert.equal(fullWorld.islands.length, 2)

  // Ocultar p0 reduz para 4 salas e 1 ilha, removendo agentes e terminais de p0.
  const withoutP0 = visibleSnapshot(snap, { p0: true })
  assert.deepEqual(
    withoutP0.projects.map((p) => p.id),
    ['p1', 'p2', 'p3', 'p4'],
  )
  assert.deepEqual(withoutP0.people.map((p) => p.id), ['a1'])
  assert.deepEqual(withoutP0.screens.map((s) => s.id), ['s1'])
  const shrunkWorld = buildWorld(withoutP0, seats)
  assert.equal(shrunkWorld.rooms.length, 4)
  assert.equal(shrunkWorld.islands.length, 1)

  // Reexibir p0 restaura todas as salas, ilhas, agentes e terminais.
  const restored = visibleSnapshot(snap, { p0: false })
  assert.equal(restored.projects.length, 5)
  assert.equal(restored.people.length, 2)
  assert.equal(restored.screens.length, 2)
  const restoredWorld = buildWorld(restored, seats)
  assert.equal(restoredWorld.rooms.length, 5)
  assert.equal(restoredWorld.islands.length, 2)

  // Ocultar todos deixa o cenário vazio sem erro.
  const allHidden = Object.fromEntries(projects.map((p) => [p.id, true]))
  const emptySnap = visibleSnapshot(snap, allHidden)
  assert.deepEqual(emptySnap.projects, [])
  assert.deepEqual(emptySnap.people, [])
  assert.deepEqual(emptySnap.screens, [])
  assert.equal(buildWorld(emptySnap, seats).rooms.length, 0)
})

test('placas de sala respeitam o espaço da baia ao afastar o zoom sem crescer de perto', () => {
  // Close-up: nunca cresce acima da escala natural.
  assert.deepEqual(roomTagMetrics(320, 0), { scale: 1, opacity: 1 })
  // Visão distante com várias salas lado a lado: largura escalada cabe na baia com folga.
  const mid = roomTagMetrics(72, 10)
  assert.ok(mid.scale > 0.45 && mid.scale < 0.6)
  assert.ok(mid.scale * ROOM_TAG_WIDTH <= 72 - 6 + 1e-6)
  assert.equal(mid.opacity, 1)
  // Vista lateral (salas empilhadas na vertical): usa o espaçamento vertical.
  const side = roomTagMetrics(6, 44)
  assert.equal(side.scale, 1)
  assert.equal(side.opacity, 1)
  const sideFar = roomTagMetrics(4, 24)
  assert.ok(sideFar.scale * ROOM_TAG_HEIGHT <= 24 - 4 + 1e-6)
  // Muito distante: reduz opacidade suavemente até ocultar.
  const far = roomTagMetrics(42, 4)
  assert.ok(far.opacity > 0 && far.opacity < 1)
  assert.equal(roomTagMetrics(20, 2).opacity, 0)
})

test('presets de largura da estação ciclam entre S, M e L com fallback seguro para S', () => {
  assert.deepEqual(STATION_WIDTHS, { S: 400, M: 560, L: 740 })
  assert.equal(parseStationWidth('S'), 'S')
  assert.equal(parseStationWidth('M'), 'M')
  assert.equal(parseStationWidth('L'), 'L')
  assert.equal(parseStationWidth('XL'), 'S')
  assert.equal(parseStationWidth(null), 'S')
  assert.equal(parseStationWidth(undefined), 'S')
  assert.equal(nextStationWidth('S'), 'M')
  assert.equal(nextStationWidth('M'), 'L')
  assert.equal(nextStationWidth('L'), 'S')
})
