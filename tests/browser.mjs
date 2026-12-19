// Run against a started Office server. Inventory and messaging are isolated to this browser.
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
page.on('pageerror', (e) => errors.push(e.message))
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
await page.addInitScript((p) => {
  window.EventSource = class {
    constructor() {
      window.officeEmit = (p) => this.onmessage({ data: JSON.stringify(p) })
      setTimeout(() => window.officeEmit(p), 20)
    }
    close() {}
  }
}, packet)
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
  const seats = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('orca-office:seats')),
  )
  assert.equal(Object.keys(seats.alpha).length, 5)
  await page.reload()
  await page.locator('.room-link').first().waitFor()
  assert.deepEqual(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('orca-office:seats')),
    ),
    seats,
  )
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
  await page.getByText('Qual caminho?', { exact: true }).waitFor()
  await page.waitForTimeout(3400)
  const badge = page.getByRole('button', {
    name: 'Abrir agente Sessão 0',
    exact: true,
  })
  await badge.evaluate((el) => el.click())
  await page.getByText('Histórico person0').waitFor()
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
  await page.getByText('Aberto no Orca.').waitFor()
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
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('orca-office:notices')),
  )
  assert.equal(stored.person2.text, 'Resposta pronta')
  // the reloaded base reports person2 as done, so the stored highlight comes back
  await page.addInitScript(
    (p) => {
      window.EventSource = class {
        constructor() {
          window.officeEmit = (p) => this.onmessage({ data: JSON.stringify(p) })
          setTimeout(() => window.officeEmit(p), 20)
        }
        close() {}
      }
    },
    { ...packet, people: people.map((x) => (x.id === 'person2' ? { ...x, state: 'done' } : x)) },
  )
  await page.reload()
  await page.locator('.map-tag.done[title="Resposta pronta"]').waitFor()
  await page.locator('.agent-link .bust.notice').first().waitFor()
  await page.locator('.agent-link').filter({ hasText: 'Sessão 2' }).click()
  await page.getByText('Histórico person2').waitFor()
  assert.equal(await balloon.count(), 0)
  assert.equal(await page.locator('.bust.notice').count(), 0)
  assert.equal(await page.locator('.chip.ready').count(), 0)
  assert.equal(await page.locator('.map-tag.small.ready').count(), 0)
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem('orca-office:notices'))),
    {},
  )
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
  // First person: enter, land facing the selected agent, walk without crossing
  // furniture, and leave back to the same orbit framing, in fullscreen.
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page.waitForTimeout(1500)
  const view = () => page.evaluate(() => window.officeCamera())
  const orbit = await view()
  const firstPerson = page.getByRole('button', { name: 'Primeira pessoa' })
  await firstPerson.click()
  assert.equal(await firstPerson.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getByRole('button', { name: /^Aproximar/ }).count(), 0)
  await page.waitForTimeout(400)
  assert.ok(Math.abs((await view()).eye[1] - 1.6) < 1e-6, 'olho fora de 1,6 m')
  await page.locator('.agent-link').filter({ hasText: 'Sessão 0' }).click()
  await page.getByText('Histórico person0').waitFor()
  await page.waitForTimeout(600)
  let seen = await view()
  const [ax, az] = seen.agents.person0
  const gap = Math.hypot(ax - seen.eye[0], az - seen.eye[2])
  assert.ok(gap > 0.9 && gap < 2.5, 'longe do agente: ' + gap.toFixed(2))
  const aim =
    (seen.dir[0] * (ax - seen.eye[0]) + seen.dir[2] * (az - seen.eye[2])) /
    (Math.hypot(seen.dir[0], seen.dir[2]) * gap)
  assert.ok(aim > 0.95, 'não está de frente para o agente')
  assert.equal(seen.target, 'person0')
  // the station works as usual: send a message without leaving first person
  const before = sends.length
  await emit([{ ...people[0], state: 'done' }])
  await page.locator('#message:enabled').waitFor()
  await page.locator('#message').fill('Oi, de perto')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  for (let i = 0; i < 50 && sends.length === before; i++) await page.waitForTimeout(100)
  assert.equal(sends.at(-1)?.id, 'person0')
  assert.equal(await firstPerson.getAttribute('aria-pressed'), 'true')
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.down('KeyW')
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(200)
    seen = await view()
    const [x, , z] = seen.eye
    assert.ok(
      !seen.obstacles.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1),
      `entrou num móvel em ${x.toFixed(2)},${z.toFixed(2)}`,
    )
  }
  await page.keyboard.up('KeyW')
  await page.getByRole('button', { name: 'Tela cheia' }).click()
  await firstPerson.click()
  assert.equal(await firstPerson.getAttribute('aria-pressed'), 'false')
  assert.equal(await page.locator('section.stage.full, section.stage.focus').count(), 1)
  await page.getByText('Histórico person0').waitFor()
  await page.waitForTimeout(400)
  seen = await view()
  assert.ok(
    seen.eye.every((c, i) => Math.abs(c - orbit.eye[i]) < 0.05),
    'a órbita não voltou ao enquadramento anterior',
  )
  await page.getByRole('button', { name: 'Sair da tela cheia' }).click()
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
  assert.deepEqual(errors, [])
  console.log(
    'OK: salas, limites de uso, primeira pessoa, ilhas persistentes, avisos destacados até a consulta, sugestões de skills, campo travado durante o turno, aviso de espera com "Abrir no Orca", seleção em movimento, fila, falha, rascunho, terminais e troca de idioma.',
  )
} finally {
  await browser.close()
}
