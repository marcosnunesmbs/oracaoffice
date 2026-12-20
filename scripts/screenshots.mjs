// Regenerates the README screenshots (docs/screenshot.png in English, docs/character-editor.png,
// docs/screenshot-pt-BR.png) with
// mocked, realistic data — nothing from the real Orca sessions. Needs `npm run dev` running and
// ADMIN_PASSWORD (env or .env), since the 3D models need a session. Usage: node scripts/screenshots.mjs
import { mockOffice } from './mock-office.mjs'
import { chromium } from 'playwright'
const base = process.env.OFFICE_URL || 'http://127.0.0.1:4317'
try {
  process.loadEnvFile('.env')
} catch {}
const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1360, height: 850 } })
await page.request.post(base + '/api/auth/login', {
  headers: { Origin: new URL(base).origin },
  data: { password: process.env.ADMIN_PASSWORD },
})
const min = (n) => String(Date.now() - n * 60000)
const projects = [
  { id: 'web', name: 'web-app' },
  { id: 'api', name: 'payments-api' },
  { id: 'docs', name: 'docs-site' },
]
const MODELS = { claude: ['claude-opus-5-5', 'Opus 5.5'], codex: ['gpt-6.3-astra', 'GPT-6.3-Astra'] }
const person = (id, project, provider, kind, state, title, ago, screen = '', branch = 'main') => ({
  id, project, workspace: project, provider, kind, state, title, screen, reply: '', stamp: min(ago),
  branch, model: MODELS[provider][0], modelName: MODELS[provider][1],
})
const people = [
  person('a0', 'web', 'codex', 'chat', 'working', 'Refactor checkout form', 2, '', 'feat/checkout'),
  person('a1', 'web', 'claude', 'chat', 'attention', 'Migrate auth to OAuth', 1),
  person('a2', 'web', 'claude', 'chat', 'working', 'Review login rate limit', 4),
  person('a3', 'web', 'codex', 'chat', 'working', 'Fix flaky e2e tests', 7),
  person('a4', 'web', 'claude', 'terminal', 'sleeping', 'Update dependencies', 35, 'term1'),
  person('b0', 'api', 'claude', 'chat', 'working', 'Add webhook retries', 3),
  person('b1', 'api', 'codex', 'chat', 'idle', 'Write API docs', 18),
  person('c0', 'docs', 'claude', 'chat', 'idle', 'Translate guides', 50),
]
const screens = [{ id: 'term1', title: 'npm', project: 'web', workspace: 'web', pane: 'term1', live: true }]
const packet = {
  projects, people, screens, revision: 0, base: true, at: Date.now(), ms: 5,
  partial: false, error: '', removed: {}, notes: [],
}
await mockOffice(page, packet)
let language = { effective: 'en', choice: 'auto', orca: 'en' }
await page.route('**/api/auth/status', (r) => r.fulfill({ json: { authenticated: true, language: language.effective } }))
await page.route('**/api/theme', async (r) => r.fulfill({ json: { ...(await (await r.fetch()).json()), language } }))
await page.route('**/api/settings', (r) => {
  const choice = r.request().postDataJSON()?.language
  language = { effective: choice === 'auto' ? language.orca : choice, choice, orca: language.orca }
  r.fulfill({ json: { language } })
})
const now = Date.now()
const win = (kind, label, used, reset = null) => ({ kind, label, used, resetsAt: null, reset })
await page.route('**/api/usage', (r) =>
  r.fulfill({
    json: {
      at: now,
      error: '',
      providers: [
        { provider: 'claude', plan: 'max', updatedAt: now, stale: false, windows: [win('5h', null, 38, '20:00'), win('week', null, 61, 'Tue 0:00')] },
        { provider: 'codex', plan: 'plus', updatedAt: now, stale: false, windows: [win('5h', null, 12, '18:30'), win('week', null, 24)] },
      ],
    },
  }),
)
await page.route('**/api/skills', (r) => r.fulfill({ json: { error: '', skills: [] } }))
await page.route('**/api/history/*', (r) => {
  const id = r.request().url().split('/').pop()
  const messages =
    id === 'a2'
      ? [
          { role: 'user', text: 'Pode revisar o login e ver se o limite de tentativas está certo?' },
          {
            role: 'assistant',
            text:
              'Revisei `server/auth.ts`. O limite está correto:\n\n' +
              '- **5 tentativas** por minuto por cliente\n' +
              '- resposta `429` com `Retry-After`\n' +
              '- atrás de um túnel local, vale o IP que o túnel informa\n\n' +
              'Só acrescentei um teste para o caso do túnel. Todos os testes passam.',
          },
        ]
      : [{ role: 'assistant', text: 'Working on it.' }]
  r.fulfill({ json: { messages, limited: false, working: false, tool: '' } })
})
try {
  await page.goto(base)
  await page.locator('.chip.usage').first().waitFor()
  await page.waitForTimeout(1500)
  await page.evaluate(
    (d) => window.officeEmit(d),
    {
      ...packet, revision: 1, base: false, projects: [], screens: [],
      people: [{ ...people[2], state: 'done', stamp: String(Date.now()) }],
      notes: [{ id: 'a2', text: 'Rate limit checked, tests pass.' }],
    },
  )
  await page.locator('.chip.ready').waitFor()
  await page.locator('.room-link', { hasText: 'web-app' }).click()
  await page.getByRole('button', { name: 'Show agents of web-app' }).click()
  await page.waitForTimeout(4000)
  await page.screenshot({ path: 'docs/screenshot.png' })
  // the character editor (desktop), closed without saving
  await page.getByRole('button', { name: 'My character', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Your character' })
  await editor.waitFor()
  await page.waitForTimeout(3000)
  await page.screenshot({ path: 'docs/character-editor.png' })
  await page.keyboard.press('Escape')
  await editor.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: /^Language/ }).click()
  await page.getByRole('menu', { name: 'Language' }).getByRole('menuitemradio', { name: 'Português (Brasil)', exact: true }).click()
  await page.locator('.list-label', { hasText: 'PROJETOS' }).waitFor()
  await page.locator('.agent-link', { hasText: 'Review login rate limit' }).click()
  await page.getByText('O limite está correto').waitFor()
  await page.waitForTimeout(4000)
  await page.screenshot({ path: 'docs/screenshot-pt-BR.png' })
  console.log('ok')
} finally {
  await browser.close()
}
