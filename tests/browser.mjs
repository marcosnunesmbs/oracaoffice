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
  provider: 'codex',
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
await page.route('**/api/history/*', (route) =>
  route.fulfill({
    json: {
      messages: [
        {
          role: 'assistant',
          text: 'Histórico ' + route.request().url().split('/').pop(),
        },
      ],
    },
  }),
)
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
try {
  await page.goto(base)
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
  await page.getByRole('button', { name: 'Voltar ao escritório' }).click()
  await page
    .getByRole('button', { name: 'Abrir agente Sessão 1', exact: true })
    .evaluate((el) => el.click())
  await page.getByText('Histórico person1').waitFor()
  await page.locator('#message').fill('Outro destino')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await page.getByText(/Envio sem confirmação/).waitFor()
  assert.equal(await page.locator('#message').inputValue(), 'Outro destino')
  assert.deepEqual(
    sends.map((s) => s.id),
    ['person0', 'person1'],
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
  await page.locator('#message').fill('Mensagem ao agente')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await page.getByText('Mensagem ao agente entregue · teste').waitFor()
  await page.evaluate((d) => window.officeEmit(d), {
    ...delta,
    revision: 2,
    notes: [],
    people: [{ ...people[4], state: 'sleeping' }],
  })
  assert.ok(
    await page
      .getByRole('button', { name: 'Enviar', exact: true })
      .isDisabled(),
  )
  assert.deepEqual(errors, [])
  console.log(
    'OK: salas, ilhas persistentes, avisos, seleção em movimento, fila, falha, rascunho e terminais.',
  )
} finally {
  await browser.close()
}
