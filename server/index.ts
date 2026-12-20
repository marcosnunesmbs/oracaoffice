import express from 'express'
import os from 'node:os'
import path from 'node:path'
import { Auth, clientKey, isSecureRequest, parseCookies, SESSION_COOKIE } from './auth.ts'
import { Feed } from './feed.ts'
import { call, deliverMessage, inventory } from './orca.ts'
import { SessionModels } from './models.ts'
import { currentOrca } from './theme.ts'
import { resolveLanguage } from './language.ts'
import { SettingsStore } from './settings.ts'
import { UsageReader } from './usage.ts'
import { SkillReader } from './skills.ts'
import { historyView, revealWorktree } from './history.ts'

try {
  process.loadEnvFile(path.resolve('.env'))
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
}

const app = express()
const port = Number(process.env.PORT || 4317)
const host = process.env.HOST || '0.0.0.0'
const openHost = host === '0.0.0.0' || host === '::'
const auth = new Auth(process.env.ADMIN_PASSWORD || '', process.env.SESSION_SECRET || undefined)
const models = new SessionModels()
const feed = new Feed(async () => models.attach(await inventory()))
const usage = new UsageReader()
const skills = new SkillReader()
const settings = new SettingsStore()
feed.onInventory = (p, inventory) => {
  try {
    settings.observe(p, inventory)
  } catch (error) {
    // A disk error should not interrupt the inventory stream.
    console.error('Cannot persist office preferences', error)
  }
}
// The office language: the saved choice, else Orca's, else the machine's, else English.
const machineLocale = Intl.DateTimeFormat().resolvedOptions().locale
async function language() {
  const { uiLanguage } = await currentOrca()
  return resolveLanguage(settings.get().language, uiLanguage, machineLocale)
}
const dev = process.argv.includes('--dev')
function networkHosts() {
  const names = new Set(['127.0.0.1', 'localhost'])
  if (!openHost) {
    names.add(host)
    return names
  }
  names.add('0.0.0.0')
  const pc = os.hostname().toLowerCase()
  if (pc) {
    names.add(pc)
    names.add(pc + '.local')
  }
  for (const list of Object.values(os.networkInterfaces())) {
    for (const addr of list || []) {
      if (addr.family === 'IPv4' || addr.family === 'IPv6') {
        names.add(addr.family === 'IPv6' ? '[' + addr.address + ']' : addr.address)
      }
    }
  }
  return names
}
const allowedHosts = networkHosts()
const extraOrigins = new Map<string, Set<string>>()
const extraHostnames = new Set<string>()
for (const entry of (process.env.ALLOWED_ORIGINS || '').split(',')) {
  const raw = entry.trim()
  if (!raw) continue
  const url = new URL(raw)
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin === 'null') {
    throw new Error('ALLOWED_ORIGINS inválido: ' + raw)
  }
  const reqHost = url.host.toLowerCase()
  let set = extraOrigins.get(reqHost)
  if (!set) {
    set = new Set()
    extraOrigins.set(reqHost, set)
  }
  set.add(url.origin.toLowerCase())
  extraHostnames.add(url.hostname.toLowerCase())
}
const allowedOrigins = (reqHost: string | undefined): Set<string> | null => {
  if (!reqHost) return null
  const lower = reqHost.toLowerCase()
  const extra = extraOrigins.get(lower)
  if (extra) return extra
  if (!allowedHosts.has(lower.replace(/:\d+$/, ''))) {
    // Re-check interfaces in case a VPN/LAN IP changed after startup.
    for (const h of networkHosts()) allowedHosts.add(h)
  }
  const suffix = ':' + port
  const bare = lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : ''
  if (!bare || !allowedHosts.has(bare)) return null
  return new Set(['http://' + lower])
}
app.disable('x-powered-by')
app.use((req, res, next) => {
  const expected = allowedOrigins(req.headers.host)
  const origin = req.headers.origin?.toLowerCase()
  if (!expected || (origin && !expected.has(origin)) || (req.method === 'POST' && (!origin || !expected.has(origin)))) {
    res.status(403).end()
    return
  }
  next()
})
app.use('/api/preferences', express.json({ limit: '512kb' }))
app.use('/api', express.json({ limit: '64kb' }), (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.get('/api/auth/status', async (req, res) => {
  // the effective language is public so the sign-in screen shows in it
  res.json({ authenticated: auth.isAuthenticated(req.headers.cookie), language: (await language()).effective })
})
app.post('/api/auth/login', (req, res) => {
  const key = clientKey(req)
  const retry = auth.rateLimitRetry(key)
  if (retry > 0) {
    res.set('Retry-After', String(retry))
    res.status(429).json({ error: 'rate_limited:' + retry })
    return
  }
  const password = req.body?.password
  if (!auth.verifyPassword(password)) {
    auth.recordFailure(key)
    res.status(401).json({ error: 'invalid_password' })
    return
  }
  auth.clearFailures(key)
  const token = auth.createToken()
  res.set('Set-Cookie', auth.cookieHeader(token, isSecureRequest(req)))
  res.json({ ok: true })
})
app.post('/api/auth/logout', (req, res) => {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE]
  auth.revoke(token)
  res.set('Set-Cookie', auth.clearCookieHeader(isSecureRequest(req)))
  res.json({ ok: true })
})
app.use('/api', (req, res, next) => {
  if (!auth.isAuthenticated(req.headers.cookie)) {
    res.status(401).json({ error: 'auth_required' })
    return
  }
  next()
})
app.get('/api/preferences', (_req, res) => res.json(settings.snapshot()))
app.post('/api/preferences', (req, res) => {
  if (!settings.updatePreferences(req.body)) {
    res.status(400).json({ error: 'invalid_settings' })
    return
  }
  res.json(settings.snapshot())
})
app.get('/api/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  res.flushHeaders()
  const stopPreferences = settings.subscribe((prefs) => {
    res.write('event: preferences\ndata: ' + JSON.stringify(prefs) + '\n\n')
  })
  const unsubscribe = feed.subscribe((p) =>
    res.write('data: ' + JSON.stringify(p) + '\n\n'),
  )
  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000)
  res.on('close', () => {
    clearInterval(heartbeat)
    stopPreferences()
    unsubscribe()
  })
})
app.get('/api/snapshot', (req, res) => res.json(feed.base()))
app.get('/api/theme', async (_req, res) => {
  const { theme } = await currentOrca()
  res.json({ ...theme, language: await language() })
})
// Office-wide language setting, saved outside Orca's files.
app.post('/api/settings', async (req, res) => {
  if (!settings.setLanguage(req.body?.language)) {
    res.status(400).json({ error: 'invalid_settings' })
    return
  }
  res.json({ language: await language() })
})
// The user's own character, kept with the office settings so every device shows the same one.
app.get('/api/avatar', (_req, res) => res.json({ avatar: settings.get().avatar }))
app.post('/api/avatar', (req, res) => {
  const avatar = settings.setAvatar(req.body?.avatar)
  if (!avatar) {
    res.status(400).json({ error: 'invalid_avatar' })
    return
  }
  res.json({ avatar })
})
// Provider usage limits; read from Orca only when a client asks (~once a minute).
app.get('/api/usage', async (_req, res) => res.json(await usage.read()))
// Installed skills for the station's "/" suggestions; read only when a station asks (~once a minute).
app.get('/api/skills', async (_req, res) => {
  const { skills: list, error } = await skills.read()
  res.json({ skills: list, error })
})
app.get('/api/history/:id', async (req, res) => {
  const p = feed.data.people.find((p) => p.id === req.params.id)
  if (!p) {
    res.sendStatus(404)
    return
  }
  res.json(historyView(await call(['agent', 'read', 'orca_session_id:' + p.id, '--limit', '100'])))
})
// "Abrir no Orca" for an agent waiting on the user: Orca shows the session's tab when it can;
// otherwise the station gets project and title so the user can find it.
app.post('/api/reveal/:id', async (req, res) => {
  const p = feed.data.people.find((p) => p.id === req.params.id)
  if (!p) {
    res.sendStatus(404)
    return
  }
  const project = feed.data.projects.find((r) => r.id === p.project)?.name || p.workspace
  const where = { project, title: p.title }
  try {
    if (p.screen && feed.data.screens.some((s) => s.live && s.id === p.screen)) {
      await call(['terminal', 'switch', '--terminal', p.screen])
      res.json({ shown: true })
      return
    }
    const worktree = revealWorktree(await call(['agent', 'show', 'orca_session_id:' + p.id]))
    if (!worktree) throw Error('no_worktree')
    await call(['worktree', 'activate', '--worktree', 'id:' + worktree])
    res.json({ shown: false, opened: true, where })
  } catch {
    res.json({ shown: false, where })
  }
})
app.get('/api/screen/:id', async (req, res) => {
  const t = feed.data.screens.find((t) => t.id === req.params.id && t.live)
  if (!t) {
    res.sendStatus(404)
    return
  }
  const r = await call(['terminal', 'read', '--terminal', t.id, '--screen'])
  const frame = r.terminal?.tail
  if (r.terminal?.source !== 'screen' || !Array.isArray(frame))
    throw Error('screen_unavailable')
  res.json({ text: frame.join('\n') })
})
const receipts = new Map<
  string,
  { id: string; text: string; job: Promise<object>; at: number }
>()
app.post('/api/message/:id', async (req, res) => {
  const p = feed.data.people.find((p) => p.id === req.params.id)
  if (!p) {
    res.sendStatus(404)
    return
  }
  const { text, action } = req.body || {}
  if (
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 16000 ||
    typeof action !== 'string' ||
    !/^[0-9a-f-]{36}$/i.test(action)
  ) {
    res.sendStatus(400)
    return
  }
  for (const [k, v] of receipts)
    if (Date.now() - v.at > 3600000) receipts.delete(k)
  let receipt = receipts.get(action)
  if (receipt && (receipt.id !== p.id || receipt.text !== text)) {
    res.sendStatus(409)
    return
  }
  if (!receipt) {
    if (feed.error || !feed.at || Date.now() - feed.at > 60000) {
      res
        .status(409)
        .json({ error: 'stale_inventory' })
      return
    }
    const job = deliverMessage(p, feed.data.screens, text).then((r) => ({
      accepted: r.accepted !== false,
      queued: r.queued === true || r.status === 'queued',
      requestId: r.requestId || r.messageId || r.message?.id || '',
      channel: p.kind,
    }))
    receipt = { id: p.id, text, job, at: Date.now() }
    receipts.set(action, receipt)
  }
  res.json(await receipt.job)
})
app.use('/api', (_req, res) => res.sendStatus(404))
app.use('/kit', (req, res, next) => {
  if (!auth.isAuthenticated(req.headers.cookie)) {
    res.status(401).end()
    return
  }
  next()
})
for (const kit of ['kit-office', 'kit-modern-restaurant-cafe', 'polyfork-decor', 'polyfork-city'])
  app.use('/kit', express.static(path.resolve('assets', kit), { index: false }))
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      hmr: false,
      fs: { strict: true },
      allowedHosts: openHost ? true : [...allowedHosts, ...extraHostnames],
    },
    appType: 'spa',
  })
  // Prevent proxies (e.g. Cloudflare caching .css by extension) and mobile
  // browsers from pairing a stale /src/style.css with a newer /src/main.tsx.
  app.use((_req, res, next) => {
    res.setHeader('CDN-Cache-Control', 'no-store')
    const set = res.setHeader.bind(res)
    res.setHeader = ((name: string, value: number | string | readonly string[]) =>
      set(name, name.toLowerCase() === 'cache-control' ? 'no-store' : value)) as typeof res.setHeader
    next()
  })
  app.use(vite.middlewares)
} else app.use(express.static(path.resolve('dist')))
app.use(
  (
    e: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    res.status(502).json({ error: e.message })
  },
)
app.listen(port, host, () => {
  const urls = ['http://127.0.0.1:' + port]
  if (openHost) {
    for (const list of Object.values(os.networkInterfaces())) {
      for (const addr of list || []) {
        if (addr.family === 'IPv4' && !addr.internal) urls.push('http://' + addr.address + ':' + port)
      }
    }
  }
  for (const origins of extraOrigins.values()) {
    for (const origin of origins) urls.push(origin)
  }
  console.log('Orca Office · ' + urls.join(' · '))
})
