// Run after npm run build. Start an isolated office and use two independent
// browser profiles. Only the inventory is synthetic, preferences use real SSE.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const host = '127.0.0.1'
const free = createServer().listen(0, host)
await once(free, 'listening')
const port = free.address().port
await new Promise(resolve => free.close(resolve))
const base = 'http://' + host + ':' + port
const password = randomUUID()
const dir = mkdtempSync(join(tmpdir(), 'orca-prefs-'))
const server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
  windowsHide: true,
  env: { ...process.env, HOST: host, PORT: String(port), ADMIN_PASSWORD: password, SESSION_SECRET: randomUUID(),
    ORCA_OFFICE_DATA: dir, ORCA_CLI_COMMAND: join(dir, 'no-cli') },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const errors = []
let browser
const legacy = {
  hidden: { a: true }, expanded: { b: true }, 'station-width': 'M', 'show-city': true,
  'city-time-mode': 'night', view: 'person', person: { x: 0, z: 0, yaw: 1, pitch: 0 },
  notices: { agent: { text: 'Pronto', time: 123 } },
}
async function open(restore = false) {
  const page = await browser.newPage({ viewport: { width: 1250, height: 760 } })
  page.on('pageerror', e => errors.push(e.message))
  const login = await page.request.post(base + '/api/auth/login', {
    headers: { Origin: base }, data: { password },
  })
  assert.equal(login.status(), 200)
  await page.addInitScript(data => {
    for (const [key, value] of Object.entries(data))
      localStorage.setItem('orca-office:' + key, JSON.stringify(value))
    // Keep the authenticated event stream, substitute only Orca's unnamed events.
    window.EventSource = class extends EventSource {
      set onmessage(fn) {
        const packet = {
          base: true, at: Date.now(), ms: 10, revision: 1, partial: false, error: '',
          notes: [], removed: {}, screens: [],
          projects: [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }],
          people: [{ id: 'agent', project: 'b', workspace: 'b', provider: 'codex',
            kind: 'chat', state: 'done', title: 'Worker', screen: '', reply: '', stamp: '' }],
        }
        setTimeout(() => fn({ data: JSON.stringify(packet) }), 10)
      }
    }
  }, restore ? legacy : {})
  await page.route('**/api/history/*', route => route.fulfill({ json: { messages: [], limited: false, working: false, tool: '' } }))
  await page.route('**/api/usage', route => route.fulfill({ json: { at: Date.now(), error: '', providers: [] } }))
  await page.route('**/api/skills', route => route.fulfill({ json: { error: '', skills: [] } }))
  await page.route('**/api/theme', async route => route.fulfill({
    json: { ...await (await route.fetch()).json(), language: { choice: 'pt-BR', effective: 'pt-BR', orca: 'pt-BR' } },
  }))
  await page.goto(base)
  await page.locator('.room.hidden .room-link', { hasText: 'Alpha' }).waitFor()
  await page.locator('.room.open .agent-link .bust.notice').waitFor()
  await page.locator('[aria-label="Terceira pessoa"][aria-pressed="true"]').waitFor()
  await page.locator('[aria-label="Hora da cidade (Noite fixa)"]').waitFor()
  return page
}
try {
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw Error('server exited') })])
  const endpoint = base + '/api/preferences'
  assert.equal((await fetch(endpoint)).status, 401)
  assert.equal((await fetch(endpoint, { method: 'POST', headers: { Origin: base } })).status, 401)
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const first = await open(true)
  const second = await open()
  assert.equal(await second.evaluate(() => localStorage.getItem('orca-office:hidden')), null)
  const prefs = async () => (await (await second.request.get(endpoint)).json()).preferences
  assert.equal((await prefs())['station-width'], 'M')
  await first.locator('.room.hidden .eye').click()
  await second.locator('.room.hidden').waitFor({ state: 'detached' })
  await second.locator('[aria-label="Hora da cidade (Noite fixa)"]').click()
  await first.locator('[aria-label="Hora da cidade (Dia fixo)"]').waitFor()
  await second.locator('.agent-link').click()
  await first.locator('.bust.notice').waitFor({ state: 'detached' })
  await second.locator('[aria-label="Cenário externo"]').click()
  await first.locator('[aria-label="Cenário externo"][aria-pressed="false"]').waitFor()
  await first.locator('[aria-label="Terceira pessoa"]').click()
  await second.reload()
  await second.locator('[aria-label="Terceira pessoa"][aria-pressed="false"]').waitFor()
  await first.reload()
  await first.locator('.agent-link').waitFor()
  assert.equal(await first.locator('.bust.notice, .room.hidden').count(), 0)
  assert.equal((await prefs())['show-city'], false)
  assert.equal((await prefs())['city-time-mode'], 'day')
  assert.deepEqual((await prefs()).notices, {})
  assert.deepEqual(errors, [])
  console.log('OK: migração, autenticação, dois navegadores, projetos, alertas, câmera e cidade.')
} finally {
  await browser?.close()
  if (server.exitCode === null && !server.signalCode) {
    const exited = once(server, 'exit')
    server.kill()
    await exited
  }
  rmSync(dir, { recursive: true, force: true })
}
