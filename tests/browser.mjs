// Run against a started Office server. Inventory and messaging are isolated to this browser.
import { mockOffice } from '../scripts/mock-office.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.OFFICE_URL || 'http://127.0.0.1:4317'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1360, height: 850 } })
// The 3D models under /kit need a real session (the API itself is mocked below):
// sign in with ADMIN_PASSWORD from the environment or from .env.
try {
  process.loadEnvFile('.env')
} catch {}
if (!process.env.ADMIN_PASSWORD) throw Error('Defina ADMIN_PASSWORD (ou .env) para rodar o teste de navegador.')
const login = await page.request.post(base + '/api/auth/login', {
  headers: { Origin: new URL(base).origin },
  data: { password: process.env.ADMIN_PASSWORD },
})
assert.equal(login.status(), 200, 'login falhou: ' + login.status())
const errors = []
// Vite's dev client still tries its HMR socket (HMR is off); with two dev servers on the
// machine that socket fails, which is the dev setup's noise, not the office's
page.on('pageerror', (e) => e.message !== 'WebSocket closed without opened.' && errors.push(e.message))
const projects = [
  { id: 'alpha', name: 'Estúdio' },
  { id: 'beta', name: 'Sala livre' },
]
const people = Array.from({ length: 5 }, (_, i) => ({
  id: 'person' + i,
  project: 'alpha',
  workspace: 'workspace ' + i,
  provider: i === 3 ? 'claude' : 'codex',
  kind: i === 4 ? 'terminal' : 'chat',
  state: i === 1 ? 'attention' : 'working',
  title: 'Sessão ' + i,
  screen: i === 4 ? 'linked' : '',
  reply: '',
  stamp: '',
  branch: i === 2 ? 'feat/checkout' : 'master',
  model: i === 4 ? '' : i === 3 ? 'claude-opus-5-5' : 'gpt-6.3-astra',
  modelName: i === 4 ? '' : i === 3 ? 'Opus 5.5' : '',
}))
const screens = ['linked', 'shared'].map((id) => ({
  id,
  title: id,
  project: 'alpha',
  workspace: 'alpha',
  pane: id,
  live: true,
}))
const packet = {
  projects,
  people,
  screens,
  revision: 0,
  base: true,
  at: Date.now(),
  ms: 5,
  partial: false,
  error: '',
  removed: {},
  notes: [],
}
const sends = []
const { prefs, setInitial } = await mockOffice(page, packet)
const busy = new Set()
await page.route('**/api/history/*', (route) => {
  const id = route.request().url().split('/').pop()
  route.fulfill({
    json: {
      messages: [{ role: 'assistant', text: 'Histórico ' + id }],
      limited: false,
      working: busy.has(id),
      tool: busy.has(id) ? 'Bash' : '',
    },
  })
})
const reveals = []
await page.route('**/api/reveal/*', (route) => {
  reveals.push(route.request().url().split('/').pop())
  route.fulfill({
    json:
      reveals.length === 1
        ? { shown: false, where: { project: 'Estúdio', title: 'Sessão 1' } }
        : reveals.length === 2
          ? { shown: false, opened: true, where: { project: 'Estúdio', title: 'Sessão 1' } }
          : { shown: true },
  })
})
await page.route('**/api/screen/*', async (route) => {
  if (route.request().url().endsWith('shared'))
    await new Promise((r) => setTimeout(r, 500))
  await route
    .fulfill({
      json: { text: 'Frame de ' + route.request().url().split('/').pop() },
    })
    .catch(() => {})
})
await page.route('**/api/message/*', async (route) => {
  const id = route.request().url().split('/').pop()
  sends.push({ id, body: route.request().postDataJSON() })
  await new Promise((r) => setTimeout(r, 120))
  if (sends.length === 2) await route.abort()
  else
    await route.fulfill({
      json: { accepted: true, queued: id === 'person0', requestId: 'teste' },
    })
})
const now = Date.now()
const win = (kind, label, used, reset = null) => ({ kind, label, used, resetsAt: null, reset })
const usage = {
  at: now,
  error: '',
  providers: [
    { provider: 'claude', plan: 'pro', updatedAt: now - 120000, stale: false, windows: [win('5h', null, 20, '20:00'), win('week', null, 51, 'ter. 0:00')] },
    { provider: 'codex', plan: 'plus', updatedAt: now, stale: false, windows: [win('5h', null, 100, '16:47'), win('week', null, 16)] },
    { provider: 'copilot', plan: 'Free', updatedAt: now, stale: false, windows: [win('month', 'Chat', 0), win('month', 'Completions', 4.9)] },
    { provider: 'antigravity', plan: null, updatedAt: new Date(2026, 0, 1, 14, 5).getTime(), stale: true, windows: [win('5h', null, 0), win('week', null, 4)] },
  ],
}
// Office language: pinned to pt-BR so the assertions don't depend on this machine's Orca/locale;
// POST /api/settings is mocked and changes what /api/theme and /api/auth/status report.
let language = { effective: 'pt-BR', choice: 'auto', orca: 'pt-BR' }
const languagePosts = []
await page.route('**/api/auth/status', (route) =>
  route.fulfill({ json: { authenticated: true, language: language.effective } }),
)
await page.route('**/api/theme', async (route) => {
  const real = await route.fetch()
  route.fulfill({ json: { ...(await real.json()), language } })
})
await page.route('**/api/settings', (route) => {
  const choice = route.request().postDataJSON()?.language
  languagePosts.push(choice)
  language = { effective: choice === 'auto' ? language.orca : choice, choice, orca: language.orca }
  route.fulfill({ json: { language } })
})
// The user's character: GET/POST /api/avatar mocked; avatarFail makes the next POST answer 400.
const currentAvatar = await page.request.get(base + '/api/avatar')
let { avatar } = await currentAvatar.json()
let avatarFail = false,
  avatarGets = 0
const avatarPosts = []
await page.route('**/api/avatar', (route) => {
  if (route.request().method() === 'POST') {
    const sent = route.request().postDataJSON()?.avatar
    avatarPosts.push(sent)
    if (avatarFail) return route.fulfill({ status: 400, json: { error: 'invalid_avatar' } })
    avatar = sent
    return route.fulfill({ json: { avatar } })
  }
  avatarGets++
  route.fulfill({ json: { avatar } })
})
await page.route('**/api/usage', (route) => route.fulfill({ json: usage }))
await page.route('**/api/skills', (route) =>
  route.fulfill({
    json: {
      error: '',
      skills: [
        { name: 'develop', description: 'Desenvolve', providers: ['claude'] },
        { name: 'only-codex', description: 'Só Codex', providers: ['codex'] },
        { name: 'openspec-explore', description: 'Explora ideias', providers: ['agent-skills', 'claude'] },
        { name: 'skill-creator', description: 'Cria skills', providers: ['claude', 'codex'] },
      ],
    },
  }),
)
try {
  await page.goto(base)
  // usage limits in the HUD: labels, severity, stale, details panel
  const chips = page.locator('.chip.usage')
  await chips.first().waitFor()
  assert.deepEqual(await chips.locator('.chip-btn').allInnerTexts(), [
    '20% · 51%',
    'esgotado · volta 16:47',
    'mês 4,9%',
    '0% · 4%',
  ])
  assert.deepEqual(
    await chips.evaluateAll((els) => els.map((e) => [...e.classList].filter((c) => ['ok', 'warn', 'crit', 'stale'].includes(c)).join(' '))),
    ['ok', 'crit', 'ok', 'ok stale'],
  )
  assert.equal(await page.locator('.chip.usage', { hasText: 'gemini' }).count(), 0)
  await chips.locator('.chip-btn[aria-label^="Claude:"]').click()
  const panel = page.getByRole('dialog', { name: 'Limites de uso · Claude' })
  await panel.getByText('plano pro').waitFor()
  await panel.getByText('reinicia ter. 0:00').waitFor()
  await panel.getByText('atualizado há 2 min').waitFor()
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'detached' })
  await chips.locator('.chip-btn[aria-label^="Antigravity:"]').click()
  await page.getByText('desatualizado desde 14:05').waitFor()
  await page.mouse.click(700, 600)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: /Sala livre 0/ }).click()
  await page.getByText('Esta sala está livre.').waitFor()
  await page.locator('.room-link').filter({ hasText: 'Estúdio' }).click()
  await page.getByText('1 aguardando', { exact: false }).first().waitFor()
  const seats = prefs().seats
  assert.equal(Object.keys(seats.alpha).length, 5)
  await page.reload()
  await page.locator('.room-link').first().waitFor()
  assert.deepEqual(prefs().seats, seats)
  const delta = {
    ...packet,
    revision: 1,
    base: false,
    projects: [],
    screens: [],
    people: [{ ...people[0], state: 'done' }],
    notes: [{ id: 'person0', text: 'Qual caminho?' }],
  }
  await page.evaluate((d) => window.officeEmit(d), delta)
  // far away the bubble is a dot with the text as its tooltip
  await page.locator('[title="Qual caminho?"]').or(page.getByText('Qual caminho?', { exact: true })).first().waitFor()
  await page.waitForTimeout(3400)
  const badge = page.getByRole('button', {
    name: 'Abrir agente Sessão 0',
    exact: true,
  })
  await badge.evaluate((el) => el.click())
  await page.getByText('Histórico person0').waitFor()
  // heading: provider · model (Orca's name, else its id) · project (branch) · state
  assert.match(
    (await page.locator('.station .meta').textContent()) ?? '',
    /gpt-6\.3-astra\s*·\s*Estúdio\s*\(master\)\s*·/,
  )
  assert.ok(await page.locator('.agent-link .branch', { hasText: 'feat/checkout' }).count(), 'branch no diretório')
  assert.ok(await page.locator('.agent-link .model', { hasText: 'Opus 5.5' }).count(), 'modelo no diretório')
  await page.locator('#message').fill('Teste de fila')
  await page.locator('form').evaluate((f) => {
    f.requestSubmit()
    f.requestSubmit()
  })
  await page.getByText('Na fila · teste').waitFor()
  assert.equal(sends.length, 1)
  let rev = 1
  const emit = (changed, notes = []) =>
    page.evaluate((d) => window.officeEmit(d), { ...delta, revision: ++rev, people: changed, notes })
  // an agent waiting on the user: notice + "Abrir no Orca", no form
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page
    .getByRole('button', { name: 'Abrir agente Sessão 1', exact: true })
    .evaluate((el) => el.click())
  await page.getByText('Histórico person1').waitFor()
  await page.getByText('Aguardando você.').waitFor()
  assert.equal(await page.locator('#message').count(), 0)
  const open = page.getByRole('button', { name: 'Abrir no Orca' })
  await open.click()
  await page.getByText('O Orca não confirmou. Abra no Orca: Estúdio · "Sessão 1".').waitFor()
  await open.click()
  await page.getByText('Projeto Estúdio aberto no Orca. Procure a aba "Sessão 1".').waitFor()
  await open.click()
  await page.getByText('Aberto no Orca.', { exact: true }).waitFor()
  assert.deepEqual(reveals, ['person1', 'person1', 'person1'])
  // a working agent: animated indicator, locked field, draft kept until the turn ends
  busy.add('person2')
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page
    .getByRole('button', { name: 'Abrir agente Sessão 2', exact: true })
    .evaluate((el) => el.click())
  await page.getByText('Histórico person2').waitFor()
  await page.getByRole('status', { name: 'Agente trabalhando' }).getByText('Usando Bash…').waitFor()
  assert.ok(await page.locator('#message').isDisabled())
  assert.ok(await page.getByRole('button', { name: 'Enviar', exact: true }).isDisabled())
  busy.delete('person2')
  await emit([{ ...people[2], state: 'done' }])
  await page.locator('#message:enabled').waitFor()
  await page.locator('#message').fill('Outro destino')
  await emit([{ ...people[2], state: 'working' }])
  await page.locator('#message:disabled').waitFor()
  assert.equal(await page.locator('#message').inputValue(), 'Outro destino')
  await page.locator('form').evaluate((f) => f.requestSubmit())
  await page.waitForTimeout(300)
  assert.equal(sends.length, 1)
  await emit([{ ...people[2], state: 'done' }])
  await page.locator('#message:enabled').waitFor()
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await page.getByText(/Envio sem confirmação/).waitFor()
  assert.equal(await page.locator('#message').inputValue(), 'Outro destino')
  assert.deepEqual(
    sends.map((s) => s.id),
    ['person0', 'person2'],
  )
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page.locator('.room-link').filter({ hasText: 'Estúdio' }).click()
  await page.getByRole('button', { name: 'shared', exact: true }).click()
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page
    .getByRole('button', { name: 'Abrir agente Sessão 4', exact: true })
    .evaluate((el) => el.click())
  await page
    .getByRole('button', { name: 'Tela do terminal', exact: true })
    .click()
  await page.getByText('Frame de linked').waitFor()
  await page.waitForTimeout(650)
  assert.equal(await page.locator('pre').innerText(), 'Frame de linked')
  await emit([{ ...people[4], state: 'done' }])
  await page.locator('#message:enabled').waitFor()
  await page.locator('#message').fill('Mensagem ao agente')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await page.getByText('Mensagem ao agente entregue · teste').waitFor()
  await emit([{ ...people[4], state: 'sleeping' }])
  assert.ok(
    await page
      .getByRole('button', { name: 'Enviar', exact: true })
      .isDisabled(),
  )
  // Unread reply highlight: persists, survives reload, clears on selection or on resumed work.
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await emit([{ ...people[2], state: 'done' }], [{ id: 'person2', text: 'Resposta pronta' }])
  const balloon = page.locator('.map-tag.done')
  await page.locator('.map-tag.done[title="Resposta pronta"]').waitFor()
  await page.locator('.agent-link .bust.notice').first().waitFor()
  // same highlight as "aguardando", in green: HUD chip, desk tag, directory lamps
  const ready = page.locator('.chip.ready')
  await ready.filter({ hasText: 'Terminei aqui 1' }).waitFor()
  await ready.locator('.chip-btn').click()
  await page.getByRole('menu', { name: 'Terminei aqui' }).getByRole('menuitem', { name: /Sessão 2/ }).waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.map-tag.small.ready').count(), 1)
  assert.equal(await page.locator('.agent-link .lamp.ready').count(), 1) // the room lamp stays orange: person1 is waiting
  await page.waitForTimeout(13000)
  assert.equal(await balloon.count(), 1)
  const stored = prefs().notices
  assert.equal(stored.person2.text, 'Resposta pronta')
  // the reloaded base reports person2 as done, so the stored highlight comes back
  setInitial({ ...packet, people: people.map((x) => (x.id === 'person2' ? { ...x, state: 'done' } : x)) })
  await page.reload()
  await page.locator('.map-tag.done[title="Resposta pronta"]').waitFor()
  await page.locator('.agent-link .bust.notice').first().waitFor()
  const read = page.waitForResponse(r => r.url().endsWith('/api/preferences') && r.request().postDataJSON()?.read?.id === 'person2')
  await page.locator('.agent-link').filter({ hasText: 'Sessão 2' }).click()
  await read
  await page.getByText('Histórico person2').waitFor()
  assert.equal(await balloon.count(), 0)
  assert.equal(await page.locator('.bust.notice').count(), 0)
  assert.equal(await page.locator('.chip.ready').count(), 0)
  assert.equal(await page.locator('.map-tag.small.ready').count(), 0)
  assert.deepEqual(prefs().notices, {})
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  rev = 0 // the reload started a new stream
  await emit([{ ...people[3], state: 'done' }], [{ id: 'person3', text: 'Outra resposta' }])
  await page.locator('.map-tag.done[title="Outra resposta"]').waitFor()
  await emit([{ ...people[3], state: 'working' }])
  await balloon.waitFor({ state: 'detached' })
  assert.equal(await page.locator('.bust.notice').count(), 0)
  // "/" skill suggestions in the message field
  const sent = sends.length
  const message = page.locator('#message')
  const options = page.locator('.skill-list [role=option] b')
  await page.locator('.agent-link').filter({ hasText: 'Sessão 3' }).click()
  await page.getByText('Histórico person3').waitFor()
  await page.getByRole('status', { name: 'Agente trabalhando' }).getByText('Trabalhando…').waitFor()
  assert.ok(await message.isDisabled())
  await emit([
    { ...people[0], state: 'done' },
    { ...people[3], state: 'done' },
    { ...people[4], state: 'done' },
  ])
  await page.locator('#message:enabled').waitFor()
  assert.equal(await page.getByRole('status', { name: 'Agente trabalhando' }).count(), 0)
  await message.fill('/op')
  await page.locator('.skill-list').waitFor()
  assert.deepEqual(await options.allInnerTexts(), ['/openspec-explore', '/develop'])
  await message.press('ArrowDown')
  await message.press('Enter')
  assert.equal(await message.inputValue(), '/develop ')
  assert.equal(await page.locator('.skill-list').count(), 0)
  await message.fill('/sk')
  await page.locator('.skill-list').waitFor()
  await message.press('Escape')
  assert.equal(await page.locator('.skill-list').count(), 0)
  await page.getByText('Histórico person3').waitFor()
  assert.equal(await message.inputValue(), '/sk')
  await message.fill('oi')
  await message.press('Enter')
  assert.equal(await message.inputValue(), 'oi\n')
  await message.fill('')
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page.locator('.agent-link').filter({ hasText: 'Sessão 0' }).click()
  await page.getByText('Histórico person0').waitFor()
  await message.fill('/sk')
  await page.locator('.skill-list').waitFor()
  assert.deepEqual(await options.allInnerTexts(), ['$skill-creator'])
  await message.press('Tab')
  assert.equal(await message.inputValue(), '$skill-creator ')
  await message.fill('$only')
  await page.locator('.skill-list').waitFor()
  await options.first().click()
  assert.equal(await message.inputValue(), '$only-codex ')
  await message.fill('')
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page
    .getByRole('button', { name: 'Abrir agente Sessão 4', exact: true })
    .evaluate((el) => el.click())
  await message.fill('/op')
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.skill-list').count(), 0)
  await message.fill('')
  assert.equal(sends.length, sent)
  // Third person: enter, land facing the selected agent, walk without crossing
  // furniture, and leave back to the same orbit framing, in fullscreen.
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page.waitForTimeout(1500)
  const view = () => page.evaluate(() => window.officeCamera())
  const orbit = await view()
  const thirdPerson = page.getByRole('button', { name: 'Terceira pessoa' })
  await thirdPerson.click()
  assert.equal(await thirdPerson.getAttribute('aria-pressed'), 'true')
  // the pad's zoom buttons stay: in third person they move the camera nearer or farther
  assert.equal(await page.getByRole('button', { name: /^Aproximar/ }).count(), 1)
  await page.waitForTimeout(400)
  const walking = await view()
  assert.ok(walking.self?.visible, 'personagem invisível em terceira pessoa')
  assert.ok(walking.eye[1] > 2.5 && walking.dir[1] < -0.25, 'a câmera deve olhar de cima')
  const behind = (walking.self.at[0] - walking.eye[0]) * walking.dir[0] +
    (walking.self.at[1] - walking.eye[2]) * walking.dir[2]
  assert.ok(behind > 2, 'a câmera deve ficar atrás do personagem')
  // the wheel brings the camera nearer or farther, and the distance is kept with the pose;
  // +300, −600, +300 lands back on the default distance for the rest of the walkthrough
  const reach = v => Math.hypot(v.self.at[0] - v.eye[0], v.self.at[1] - v.eye[2])
  const stage = await page.locator('section.stage canvas').first().boundingBox()
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  const wheel = async dy => {
    await page.mouse.wheel(0, dy)
    await page.waitForTimeout(900)
    return view()
  }
  const wide = await wheel(300)
  assert.ok(reach(wide) > reach(walking) + 1, 'a roda deve afastar a câmera: ' + reach(wide).toFixed(2))
  const close = await wheel(-600)
  assert.ok(reach(close) < reach(walking) - 0.8, 'a roda deve aproximar a câmera: ' + reach(close).toFixed(2))
  await page.waitForTimeout(300)
  assert.ok(prefs().person?.zoom < 3, 'distância da câmera não salva: ' + JSON.stringify(prefs().person))
  const back = await wheel(300)
  assert.ok(Math.abs(reach(back) - reach(walking)) < 0.05, 'a câmera não voltou à distância padrão')
  // person0 roams since its turn was read: put it back to work and let it sit,
  // so it isn't walking away while the user lands in front of it
  await emit([{ ...people[0], state: 'working' }])
  for (let i = 0, still = 0, was = null; i < 120 && still < 6; i++) {
    await page.waitForTimeout(150)
    const at = (await view()).agents.person0
    still = was && Math.hypot(at[0] - was[0], at[1] - was[1]) < 0.005 ? still + 1 : 0
    was = at
  }
  await page.locator('.agent-link').filter({ hasText: 'Sessão 0' }).click()
  await page.getByText('Histórico person0').waitFor()
  await page.waitForTimeout(600)
  let seen = await view()
  const [ax, az] = seen.agents.person0
  const gap = Math.hypot(ax - seen.self.at[0], az - seen.self.at[1])
  assert.ok(gap > 0.9 && gap < 2.5, 'longe do agente: ' + gap.toFixed(2))
  const aim =
    (seen.dir[0] * (ax - seen.eye[0]) + seen.dir[2] * (az - seen.eye[2])) /
    (Math.hypot(seen.dir[0], seen.dir[2]) * Math.hypot(ax - seen.eye[0], az - seen.eye[2]))
  assert.ok(aim > 0.95, 'não está de frente para o agente')
  assert.equal(seen.target, 'person0')
  // the station works as usual: send a message without leaving third person
  const before = sends.length
  await emit([{ ...people[0], state: 'done' }])
  await page.locator('#message:enabled').waitFor()
  await page.locator('#message').fill('Oi, de perto')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  for (let i = 0; i < 50 && sends.length === before; i++) await page.waitForTimeout(100)
  assert.equal(sends.at(-1)?.id, 'person0')
  assert.equal(await thirdPerson.getAttribute('aria-pressed'), 'true')
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.down('KeyW')
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(200)
    seen = await view()
    const [x, z] = seen.self.at
    assert.ok(
      !seen.obstacles.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1),
      `entrou num móvel em ${x.toFixed(2)},${z.toFixed(2)}`,
    )
  }
  await page.keyboard.up('KeyW')
  // With the city on, the door is scenery: walking into it stops at the wall.
  const cityButton = page.getByRole('button', { name: 'Cenário externo' })
  await cityButton.click()
  await page.waitForTimeout(300)
  const [doorX, doorZ] = (await view()).door
  await page.evaluate(([x, z]) => window.officeCamera().place(x, z, Math.PI), [doorX, doorZ + 1.2])
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(1500)
  await page.keyboard.up('KeyW')
  seen = await view()
  assert.ok(seen.self.at[1] > doorZ, 'saiu pela porta: z=' + seen.self.at[1].toFixed(2))
  assert.ok(seen.eye[1] > 2.5, 'a câmera deixou de seguir de cima')
  await cityButton.click()
  await page.waitForTimeout(300)
  // The user's body: walking straight into an agent standing or sitting still stops
  // about 0.7 m from it.
  {
    // find an agent that keeps still for a second
    let cam = await view()
    const still = Object.fromEntries(Object.keys(cam.agents).map((id) => [id, 0]))
    let who = null
    for (let i = 0; i < 100 && !who; i++) {
      await page.waitForTimeout(150)
      const now = await view()
      for (const [id, [x, z]] of Object.entries(now.agents)) {
        const [px, pz] = cam.agents[id] ?? [Infinity, Infinity]
        still[id] = Math.hypot(px - x, pz - z) < 0.005 ? (still[id] ?? 0) + 1 : 0
        if (still[id] >= 7 && !who) who = id
      }
      cam = now
    }
    assert.ok(who, 'nenhum agente ficou parado')
    const [bx, bz] = cam.agents[who]
    const blocked = (x, z) =>
      // the grid blocks whole 0.2 m cells around furniture inflated by 0.22 m
      cam.obstacles.some(([a, b, c, d]) => x > a - 0.45 && x < c + 0.45 && z > b - 0.45 && z < d + 0.45) ||
      Object.entries(cam.agents).some(([id, [ox, oz]]) => id !== who && Math.hypot(ox - x, oz - z) < 0.9)
    let start = null
    for (let k = 0; k < 32 && !start; k++) {
      const a = (k * Math.PI) / 16
      const along = (r) => [bx + Math.sin(a) * r, bz + Math.cos(a) * r]
      let clear = true
      for (let r = 0.75; r <= 1.8 && clear; r += 0.05) clear = !blocked(...along(r))
      if (clear) start = { at: along(1.8), yaw: a + Math.PI }
    }
    if (start) {
      await page.evaluate(([x, z, yaw]) => window.officeCamera().place(x, z, yaw), [...start.at, start.yaw])
      await page.keyboard.down('KeyW')
      let closest = Infinity,
        moved = false
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(150)
        const now = await view()
        const [ex, ez] = now.self.at,
          [ox, oz] = now.agents[who]
        moved ||= Math.hypot(ox - bx, oz - bz) > 0.02
        closest = Math.min(closest, Math.hypot(ex - ox, ez - oz))
      }
      await page.keyboard.up('KeyW')
      if (moved) {
        // the agent set off meanwhile: it may come to ~0.5 m, but nobody walks through anybody
        assert.ok(closest > 0.45, 'atravessou o agente: ' + closest.toFixed(2))
      } else {
        assert.ok(closest > 0.65, 'entrou no corpo do agente: ' + closest.toFixed(2))
        assert.ok(closest < 0.8, 'parou longe do agente: ' + closest.toFixed(2))
      }
    } else console.log('aviso: nenhum lado livre em volta de um agente parado; corpo não verificado')
  }
  // Agents give way: stand in front of an agent walking off to an island; it
  // goes round the user or waits, and never walks through them.
  {
    // out of the way first (the user was left right beside the desks)
    const [bx0] = (await view()).bounds
    await page.evaluate((x) => window.officeCamera().place(x, 0, Math.PI / 2), bx0 + 1.6)
    // send it somewhere: back to the desk if it is roaming, off to roam if it is working
    const atDesk = (await view()).goals.person3?.startsWith('desk:')
    await emit([{ ...people[3], state: atDesk ? 'idle' : 'working' }])
    let from = null,
      heading = null
    for (let i = 0; i < 120 && !heading; i++) {
      await page.waitForTimeout(150)
      const p = (await view()).agents.person3
      if (!from) from = p
      else if (Math.hypot(p[0] - from[0], p[1] - from[1]) > 0.4) heading = [p, from]
    }
    if (!heading) console.log('DIAG', JSON.stringify(await view(), (k, v) => (k === 'obstacles' ? undefined : v)))
    assert.ok(heading, 'o agente não começou a andar')
    const cam = await view()
    const [[ax, az], [fx, fz]] = heading
    const len = Math.hypot(ax - fx, az - fz)
    const free = (x, z) => !cam.obstacles.some(([a, b, c, d]) => x > a - 0.25 && x < c + 0.25 && z > b - 0.25 && z < d + 0.25)
    const ahead = [1.4, 1.1, 1.8]
      .map((r) => [ax + ((ax - fx) / len) * r, az + ((az - fz) / len) * r])
      .find(([x, z]) => free(x, z))
    if (ahead) {
      await page.evaluate(([x, z]) => window.officeCamera().place(x, z, 0), ahead)
      let closest = Infinity
      for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(150)
        const p = (await view()).agents.person3
        closest = Math.min(closest, Math.hypot(p[0] - ahead[0], p[1] - ahead[1]))
      }
      assert.ok(closest > 0.45, 'o agente atravessou o usuário: ' + closest.toFixed(2))
    } else console.log('aviso: sem lugar livre à frente do agente; desvio não verificado')
    await emit([{ ...people[3], state: 'working' }])
  }
  await page.getByRole('button', { name: 'Tela cheia' }).click()
  await thirdPerson.click()
  assert.equal(await thirdPerson.getAttribute('aria-pressed'), 'false')
  assert.equal(await page.locator('section.stage.full, section.stage.focus').count(), 1)
  await page.getByText('Histórico person0').waitFor()
  await page.waitForTimeout(400)
  seen = await view()
  assert.ok(
    seen.eye.every((c, i) => Math.abs(c - orbit.eye[i]) < 0.05),
    'a órbita não voltou ao enquadramento anterior',
  )
  // back in the orbit, the user's character stands where third person left it
  {
    const [ex, , ez] = seen.self ? [seen.self.at[0], 0, seen.self.at[1]] : [NaN, 0, NaN]
    assert.ok(seen.self?.visible, 'o personagem do usuário não aparece na órbita')
    const last = prefs().person
    assert.ok(Math.hypot(ex - last.x, ez - last.z) < 0.05, 'o personagem não está na última posição')
  }
  await page.getByRole('button', { name: 'Sair da tela cheia' }).click()
  // Character builder: picking another model only changes the preview; "Salvar" posts it and
  // closes; a refused save keeps the panel open with a notice; arrows inside the panel don't
  // move the camera; regaining focus reads the saved look again.
  // (back to the overview first: the camera would otherwise keep following a walking agent)
  const crumb = page.locator('.hud .crumb')
  if (await crumb.isEnabled()) await crumb.click()
  const builderButton = page.getByRole('button', { name: 'Meu personagem' })
  await builderButton.click()
  const builder = page.getByRole('dialog', { name: 'Seu personagem' })
  await builder.getByRole('combobox', { name: 'Modelo' }).selectOption('blazer')
  const preview = builder.locator('.builder-turntable')
  const area = await preview.boundingBox()
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
  await page.mouse.down()
  await page.mouse.move(area.x + area.width * 0.75, area.y + area.height / 2, { steps: 4 })
  await page.mouse.up()
  const front = builder.getByRole('button', { name: 'Ver de frente' })
  await front.waitFor()
  await builder.getByRole('combobox', { name: 'Pasta' }).selectOption('none')
  await front.click()
  await builder.getByRole('button', { name: 'Girar personagem' }).waitFor()
  await builder.getByRole('combobox', { name: 'Óculos' }).selectOption('none')
  assert.equal(avatarPosts.length, 0, 'trocar uma peça não grava')
  // wait for the camera to settle from the previous step before measuring
  // (several still samples in a row: headless frames can be far apart)
  let still = await view()
  for (let i = 0, calm = 0; i < 60 && calm < 4; i++) {
    await page.waitForTimeout(150)
    const now = await view()
    calm = now.eye.every((c, j) => Math.abs(c - still.eye[j]) < 1e-4) ? calm + 1 : 0
    still = now
  }
  await builder.focus()
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(300)
  await page.keyboard.up('ArrowLeft')
  assert.ok(
    (await view()).eye.every((c, j) => Math.abs(c - still.eye[j]) < 1e-3),
    'as setas no painel moveram a câmera',
  )
  await builder.getByRole('button', { name: 'Salvar' }).click()
  await builder.waitFor({ state: 'detached' })
  assert.equal(avatarPosts.at(-1).model, 'blazer')
  assert.equal(avatarPosts.at(-1).options.bag, 'none')
  avatarFail = true
  await builderButton.click()
  assert.equal(await builder.getByRole('combobox', { name: 'Pasta' }).inputValue(), 'none')
  await builder.getByRole('combobox', { name: 'Óculos' }).selectOption('round')
  await builder.getByRole('button', { name: 'Salvar' }).click()
  await builder.getByRole('alert').filter({ hasText: 'Não foi possível salvar: Aparência inválida.' }).waitFor()
  assert.equal(avatarPosts.at(-1).options.glasses, 'round')
  avatarFail = false
  await page.keyboard.press('Escape')
  await builder.waitFor({ state: 'detached' })
  assert.equal(avatar.options.glasses, 'none', 'a recusa não deveria ter gravado')
  const gets = avatarGets
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  for (let i = 0; i < 20 && avatarGets === gets; i++) await page.waitForTimeout(100)
  assert.ok(avatarGets > gets, 'voltar o foco não releu o personagem')
  await page.locator('.agent-link').filter({ hasText: 'Sessão 0' }).click()
  await page.getByText('Histórico person0').waitFor()
  // Language: "English" in the top-bar menu translates the directory, the HUD, the station
  // and the scene at once; "Automático" goes back to Orca's language.
  assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR')
  await page.getByRole('button', { name: /^Idioma/ }).click()
  const languages = page.getByRole('menu', { name: 'Idioma' })
  assert.equal(await languages.getByRole('menuitemradio', { checked: true }).textContent(), '✓Automático: segue o Orca (Português (Brasil))')
  await languages.getByRole('menuitemradio', { name: 'English' }).click()
  await page.locator('.list-label', { hasText: 'PROJECTS' }).waitFor()
  assert.deepEqual(languagePosts, ['en'])
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  await emit([{ ...people[2], state: 'done' }], [{ id: 'person2', text: 'All set' }])
  await page.locator('.chip.ready', { hasText: "I'm done 1" }).waitFor()
  await page.getByRole('button', { name: 'Back to the office' }).waitFor()
  await page.getByText('Continue the conversation').waitFor()
  await page.locator('.map-tag.room[title*=" active"]').first().waitFor({ state: 'attached' })
  await page.getByRole('button', { name: /^Language/ }).click()
  await page.getByRole('menu', { name: 'Language' }).getByRole('menuitemradio', { name: /^Automatic/ }).click()
  await page.locator('.list-label', { hasText: 'PROJETOS' }).waitFor()
  await page.locator('.chip.ready', { hasText: 'Terminei aqui 1' }).waitFor()
  assert.deepEqual(languagePosts, ['en', 'auto'])
  // Sitting: a free seat within reach lowers the eye and is remembered; F is ignored while
  // typing; F stands up and sits; the head turns at most 100° away from the seat; a reload
  // sits again; walking stands up.
  {
    if ((await thirdPerson.getAttribute('aria-pressed')) !== 'true') await thirdPerson.click()
    await page.waitForTimeout(500)
    const cam = await view()
    const clearAt = (x, z) =>
      !cam.obstacles.some(([a, b, c, d]) => x > a - 0.45 && x < c + 0.45 && z > b - 0.45 && z < d + 0.45) &&
      Object.values(cam.agents).every(([ox, oz]) => Math.hypot(ox - x, oz - z) > 0.9)
    let seat = null,
      from = null
    for (const s of cam.seats.filter((s) => s.free)) {
      const [ax, az] = s.approach,
        len = Math.hypot(ax - s.x, az - s.z) || 1
      const at = [1.8, 1.5, 1.2].map((r) => [s.x + ((ax - s.x) / len) * r, s.z + ((az - s.z) / len) * r]).find((p) => clearAt(...p))
      if (at) {
        seat = s
        from = at
        break
      }
    }
    assert.ok(seat, 'nenhum assento livre com acesso')
    const aimAt = async () => {
      await page.evaluate(
        args => window.officeCamera().facePoint(...args),
        [...from, seat.x, 0.45, seat.z],
      )
      // headless frames are slow: wait until the camera is really there
      for (let i = 0; i < 40; i++) {
        const [x, z] = (await view()).self.at
        if (Math.hypot(x - from[0], z - from[1]) < 0.01) break
        await page.waitForTimeout(50)
      }
      await page.waitForTimeout(150)
    }
    const eyeAt = async (y) => {
      for (let i = 0; i < 20; i++) {
        if (Math.abs((await view()).self.eye[1] - y) < 0.02) return true
        await page.waitForTimeout(100)
      }
      return false
    }
    const stored = async () => prefs().person
    const low = seat.pose === 'low' ? 0.85 : 1.15
    await aimAt()
    const [px, py] = await page.evaluate(([x, z]) => window.officeCamera().pointOnScreen(x, 0.45, z), [seat.x, seat.z])
    await page.mouse.click(px, py)
    await page.waitForTimeout(300)
    // where the browser captures the mouse, that first click only captures it: the
    // view already points at the seat, so the next click sits from the crosshair
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      assert.equal((await stored()).seat, undefined, 'o clique que capturou o mouse sentou')
      await page.mouse.click(px, py)
    }
    assert.ok(await eyeAt(low), 'clicar no assento não baixou o olho: ' + (await view()).self.eye[1])
    await page.evaluate(() => document.exitPointerLock())
    assert.equal((await stored()).seat, seat.id)
    assert.equal((await view()).seats.find((s) => s.id === seat.id).free, false)
    // F typed in a field does nothing
    const search = page.locator('.sidebar input').first()
    await search.focus()
    await page.keyboard.press('KeyF')
    await page.waitForTimeout(400)
    assert.ok(await eyeAt(low), 'F no campo de busca levantou o usuário')
    await search.fill('')
    await page.evaluate(() => document.activeElement?.blur())
    // the head turns, but no more than 100° away from where the seat faces
    await page.keyboard.down('KeyE')
    await page.waitForTimeout(2500)
    await page.keyboard.up('KeyE')
    const d = (await view()).dir
    const turned = Math.abs(Math.atan2(Math.sin(Math.atan2(d[0], d[2]) - seat.face), Math.cos(Math.atan2(d[0], d[2]) - seat.face)))
    assert.ok(turned < (101 * Math.PI) / 180 && turned > (80 * Math.PI) / 180, 'giro sentado fora do limite: ' + turned)
    // F stands up, and F with the seat in sight sits again
    await page.keyboard.press('KeyF')
    assert.ok(await eyeAt(1.6), 'F não levantou')
    assert.equal((await stored()).seat, undefined)
    await aimAt()
    await page.keyboard.press('KeyF')
    assert.ok(await eyeAt(low), 'F com o assento na mira não sentou')
    // a reload sits again
    await page.reload()
    await page.locator('.room-link').first().waitFor()
    await page.waitForFunction(() => window.officeCamera?.().self?.visible)
    assert.ok(await eyeAt(low), 'recarregar não manteve sentado')
    assert.equal((await stored()).seat, seat.id)
    // walking stands up
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(600)
    await page.keyboard.up('KeyW')
    assert.ok(await eyeAt(1.6), 'andar não levantou')
    assert.equal((await stored()).seat, undefined)
  }
  // Crosshair: in third person a click on the scene captures the mouse (when the browser
  // allows it) without selecting anything; the dot and the hint show; Tab lets go.
  {
    const crumbText = async () => (await page.locator('.hud .crumb').textContent()) ?? ''
    const before = [await crumbText(), await page.locator('.station').count()]
    const box = await page.locator('section.stage canvas').first().boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(400)
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await page.locator('.crosshair-dot').waitFor()
      await page.getByText('Esc ou Tab soltam o mouse').waitFor({ timeout: 3000 })
      assert.deepEqual([await crumbText(), await page.locator('.station').count()], before, 'o clique que capturou selecionou algo')
      // the crosshair names what it points at: stand in front of an agent, looking at its chest
      let cam = await view()
      for (let i = 0; i < 60 && !Object.keys(cam.agents).length; i++) {
        await page.waitForTimeout(200)
        cam = await view()
      }
      const [id, [ax, az]] = Object.entries(cam.agents)[0]
      const f = cam.faces[id]
      const [sx, sz] = [ax + Math.sin(f) * 1.5, az + Math.cos(f) * 1.5]
      await page.evaluate(args => window.officeCamera().facePoint(...args), [sx, sz, ax, 1.1, az])
      const label = page.locator('.crosshair-label')
      await label.waitFor({ timeout: 5000 })
      assert.ok(((await label.textContent()) ?? '').trim(), 'etiqueta da mira vazia')
      assert.equal(await page.locator('.crosshair-dot.on').count(), 1)
      await page.keyboard.press('Tab')
      await page.waitForFunction(() => !document.pointerLockElement)
      await page.locator('.crosshair-dot').waitFor({ state: 'detached' })
      // (Esc is the browser's own: a synthetic Esc doesn't release the capture, so it is checked by hand)
      // Cats: aiming at one and clicking makes it do something, with a speech bubble
      const said = /Miau|Rolou|Rrrrr|Toma a pata|Fffff|Cadê meu rabo|Aaaahh|Lambe/
      let petted = false
      for (let i = 0; i < 6 && !petted; i++) {
        const [cx, cz] = (await view()).cats[0]
        await page.evaluate(args => window.officeCamera().facePoint(...args), [cx, cz - 1.1, cx, 0.17, cz])
        await page.waitForTimeout(350)
        if (!(await page.evaluate(() => !!document.pointerLockElement))) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        await page.waitForTimeout(150)
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
        petted = await page.getByText(said).first().isVisible({ timeout: 1500 }).catch(() => false)
        if (!petted) await page.waitForTimeout(800)
      }
      assert.ok(petted, 'clicar no gato não fez nada')
      await page.keyboard.press('Tab')
      await page.waitForFunction(() => !document.pointerLockElement)
    } else console.log('aviso: o navegador headless não capturou o mouse; a mira fica para a verificação manual')
  }
  assert.deepEqual(errors, [])
  console.log(
    'OK: salas, limites de uso, terceira pessoa, ilhas persistentes, avisos destacados até a consulta, sugestões de skills, campo travado durante o turno, aviso de espera com "Abrir no Orca", seleção em movimento, fila, falha, rascunho, terminais, montagem do personagem, troca de idioma e sentar em terceira pessoa.',
  )
} finally {
  // routes still in flight would otherwise hide the real failure
  await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {})
  await browser.close()
}
