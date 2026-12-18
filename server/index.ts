import express from 'express'
import path from 'node:path'
import { Feed } from './feed.ts'
import { call, deliverMessage } from './orca.ts'
import { currentTheme } from './theme.ts'
import { UsageReader } from './usage.ts'
import { SkillReader } from './skills.ts'
import { historyView, revealWorktree } from './history.ts'

const app = express()
const port = Number(process.env.PORT || 4317)
const feed = new Feed()
const usage = new UsageReader()
const skills = new SkillReader()
const dev = process.argv.includes('--dev')
const origins = new Set(
  ['127.0.0.1', 'localhost'].map((host) => 'http://' + host + ':' + port),
)
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (
    !origins.has('http://' + req.headers.host) ||
    (req.headers.origin && !origins.has(req.headers.origin)) ||
    (req.method === 'POST' && !origins.has(req.headers.origin || ''))
  ) {
    res.status(403).end()
    return
  }
  next()
})
app.use('/api', express.json({ limit: '64kb' }), (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.get('/api/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  res.flushHeaders()
  const unsubscribe = feed.subscribe((p) =>
    res.write('data: ' + JSON.stringify(p) + '\n\n'),
  )
  const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000)
  res.on('close', () => {
    clearInterval(heartbeat)
    unsubscribe()
  })
})
app.get('/api/snapshot', (req, res) => res.json(feed.base()))
app.get('/api/theme', async (_req, res) => res.json(await currentTheme()))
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
    if (!worktree) throw Error('Sessão sem worktree no Orca.')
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
    throw Error('Tela indisponível.')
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
        .json({ error: 'Inventário desatualizado. Aguarde a reconexão.' })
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
for (const kit of ['kit-office', 'kit-modern-restaurant-cafe'])
  app.use('/kit', express.static(path.resolve('assets', kit), { index: false }))
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, fs: { strict: true } },
    appType: 'spa',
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
app.listen(port, '127.0.0.1', () =>
  console.log('Orca Office · http://127.0.0.1:' + port),
)
