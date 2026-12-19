import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeUsage, UsageReader } from '../server/usage.ts'

// Anonymized shape of `orca account list --json` → result (Orca, Dec 2026).
const ACCOUNT = '11111111-2222-3333-4444-555555555555'
function sample(over: Record<string, unknown> = {}) {
  return {
    codex: {
      accounts: [{ id: ACCOUNT, email: 'pessoa@example.com', providerAccountId: ACCOUNT, workspaceLabel: 'Personal (Plus)' }],
      activeAccountId: ACCOUNT,
      systemDefault: { hasAuth: true, authKind: 'chatgpt', email: 'pessoa@example.com' },
    },
    rateLimits: {
      claude: {
        provider: 'claude',
        session: { usedPercent: 20, windowMinutes: 300, resetsAt: 1797634800000, resetDescription: '20:00' },
        weekly: { usedPercent: 51, windowMinutes: 10080, resetsAt: 1797908400000, resetDescription: 'ter. 0:00' },
        fableWeekly: null,
        monthly: null,
        extraUsage: null,
        updatedAt: 1797618647933,
        error: null,
        status: 'ok',
        planType: 'pro',
        usageMetadata: {
          credentialSource: 'keychain',
          authProvenance: 'oauth',
          attemptedAccount: { accountId: ACCOUNT, runtime: 'host' },
        },
      },
      codex: {
        provider: 'codex',
        session: { usedPercent: 100, windowMinutes: 300, resetsAt: 1797623255000, resetDescription: '16:47' },
        weekly: { usedPercent: 16, windowMinutes: 10080, resetsAt: 1798210055000, resetDescription: 'sex. 11:47' },
        monthly: null,
        rateLimitResetCredits: { availableCount: 0, credits: [] },
        planType: 'plus',
        updatedAt: 1797618650624,
        error: null,
        status: 'ok',
        usageMetadata: { readingAccount: { accountId: ACCOUNT } },
      },
      antigravity: {
        provider: 'antigravity',
        session: { usedPercent: 0, windowMinutes: 300, resetsAt: null, resetDescription: null },
        weekly: { usedPercent: 4, windowMinutes: 10080, resetsAt: null, resetDescription: null },
        buckets: [{ id: 'gemini-weekly', name: 'Gemini Models · Weekly', usedPercent: 4, windowMinutes: 10080 }],
        updatedAt: 1797618640000,
        error: null,
        status: 'ok',
      },
      copilot: {
        provider: 'copilot',
        session: null,
        weekly: null,
        monthly: null,
        buckets: [
          { name: 'Chat', usedPercent: 0, windowMinutes: 43200, resetsAt: 1798761600000, resetDescription: null },
          { name: 'Completions', usedPercent: 4.9, windowMinutes: 43200, resetsAt: 1798761600000, resetDescription: null },
        ],
        planType: 'Free',
        updatedAt: 1797618600000,
        error: null,
        status: 'ok',
      },
      gemini: { provider: 'gemini', session: null, weekly: null, status: 'unavailable', error: null },
      grok: { provider: 'grok', session: null, weekly: null, status: 'unavailable', error: 'Not signed in to Grok — run grok login' },
      minimaxCookieConfigured: false,
      copilotAuthConfigured: true,
      claudeTarget: { runtime: 'host', wslDistro: null },
      inactiveCodexAccounts: [{ id: ACCOUNT, email: 'outra@example.com' }],
      antigravityAccounts: [],
      ...over,
    },
  }
}

test('limites: só provedores com janelas de uso, em 5 h, semana e mês', () => {
  const list = normalizeUsage(sample().rateLimits, 1)
  assert.deepEqual(
    list.map((p) => p.provider),
    ['claude', 'codex', 'antigravity', 'copilot'],
  )
  const claude = list[0]
  assert.equal(claude.plan, 'pro')
  assert.deepEqual(claude.windows, [
    { kind: '5h', label: null, used: 20, resetsAt: 1797634800000, reset: '20:00' },
    { kind: 'week', label: null, used: 51, resetsAt: 1797908400000, reset: 'ter. 0:00' },
  ])
  assert.equal(list[1].windows[0].used, 100)
  // antigravity: top-level windows only, buckets ignored when those exist
  assert.deepEqual(list[2].windows.map((w) => [w.kind, w.used, w.reset]), [['5h', 0, null], ['week', 4, null]])
  // copilot: only monthly buckets
  assert.deepEqual(list[3].windows.map((w) => [w.kind, w.label, w.used]), [
    ['month', 'Chat', 0],
    ['month', 'Completions', 4.9],
  ])
  assert.equal(list[3].plan, 'Free')
})

test('limites: nada de e-mail, id de conta ou metadado de autenticação chega ao navegador', async () => {
  const reader = new UsageReader(async () => sample(), () => 1000)
  const out = JSON.stringify(await reader.read())
  for (const secret of ['@', ACCOUNT, 'usageMetadata', 'credentialSource', 'authProvenance', 'keychain', 'oauth', 'accountId', 'email'])
    assert.ok(!out.includes(secret), 'vazou: ' + secret)
})

test('limites: falha mantém o último valor como desatualizado e recupera depois', async () => {
  let t = 0,
    mode: 'ok' | 'boom' | 'provider-error' = 'ok'
  const reader = new UsageReader(
    async () => {
      if (mode === 'boom') throw new Error('Orca indisponível ou tempo de consulta excedido.')
      if (mode === 'provider-error')
        return sample({ claude: { provider: 'claude', session: null, weekly: null, status: 'error', error: 'expired' } })
      return sample()
    },
    () => t,
    55_000,
  )
  const first = await reader.read()
  assert.ok(first.providers.every((p) => !p.stale))

  mode = 'provider-error'
  t = 60_000
  const partial = await reader.read()
  const claude = partial.providers.find((p) => p.provider === 'claude')!
  assert.equal(claude.stale, true)
  assert.equal(claude.windows[1].used, 51)
  assert.equal(claude.updatedAt, 1797618647933)
  assert.equal(partial.providers.find((p) => p.provider === 'codex')!.stale, false)

  mode = 'boom'
  t = 120_000
  const down = await reader.read()
  assert.match(down.error, /Orca indisponível/)
  assert.ok(down.providers.length === 4 && down.providers.every((p) => p.stale))

  mode = 'ok'
  t = 180_000
  const back = await reader.read()
  assert.equal(back.error, '')
  assert.ok(back.providers.every((p) => !p.stale))
})

test('limites: provedor que nunca teve dados não aparece, nem após falha', async () => {
  const reader = new UsageReader(async () => {
    throw new Error('CLI do Orca indisponível. Confira ORCA_CLI_COMMAND.')
  })
  const out = await reader.read()
  assert.deepEqual(out.providers, [])
  assert.match(out.error, /CLI do Orca/)
})

test('limites: requisições simultâneas fazem uma só leitura e o cache dura ~55 s', async () => {
  let calls = 0,
    t = 0,
    release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  const reader = new UsageReader(
    async (args, options) => {
      calls++
      assert.deepEqual(args, ['account', 'list'])
      assert.equal(options?.host, true)
      await gate
      return sample()
    },
    () => t,
  )
  const both = Promise.all([reader.read(), reader.read()])
  release()
  const [a, b] = await both
  assert.equal(calls, 1)
  assert.equal(a, b)
  t = 30_000
  await reader.read()
  assert.equal(calls, 1, 'dentro de 55 s usa o cache')
  t = 56_000
  await reader.read()
  assert.equal(calls, 2, 'depois de 55 s lê de novo')
})

import { chipLabel, freshness, pace, resetText, severity, windowSeverity } from '../src/usage.ts'
import type { ProviderUsage } from '../server/usage.ts'

const provider = (windows: [kind: '5h' | 'week' | 'month', used: number, reset?: string | null, resetsAt?: number | null][], extra: Partial<ProviderUsage> = {}): ProviderUsage => ({
  provider: 'claude',
  plan: 'pro',
  updatedAt: 0,
  stale: false,
  windows: windows.map(([kind, used, reset = null, resetsAt = null]) => ({ kind, label: kind, used, reset, resetsAt })),
  ...extra,
})

test('chips de uso: rótulos de 5 h · semana, mensal e esgotado', () => {
  assert.equal(chipLabel(provider([['5h', 20], ['week', 51]])), '20% · 51%')
  assert.equal(chipLabel(provider([['month', 0], ['month', 4.9]], { provider: 'copilot' })), 'mês 4,9%')
  assert.equal(chipLabel(provider([['5h', 100, '16:47'], ['week', 16]], { provider: 'codex' })), 'esgotado · volta 16:47')
  assert.equal(chipLabel(provider([['5h', 100], ['week', 16]], { provider: 'codex' })), 'esgotado')
})

test('chips de uso: severidade pela janela mais consumida', () => {
  assert.equal(severity(provider([['5h', 69], ['week', 10]])), 'ok')
  assert.equal(severity(provider([['5h', 20], ['week', 75]])), 'warn')
  assert.equal(severity(provider([['5h', 89.9]])), 'warn')
  assert.equal(severity(provider([['5h', 90], ['week', 1]])), 'crit')
})

test('chips de uso: reset em pt-BR quando a Orca não descreve, e idade da leitura', () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const today = new Date(2026, 11, 18, 16, 47).getTime()
  const friday = new Date(2026, 11, 25, 11, 47).getTime() // 7 days ahead
  const tuesday = new Date(2026, 11, 22, 0, 0).getTime()
  const w = (resetsAt: number | null, reset: string | null = null) => ({ kind: '5h' as const, label: '', used: 1, resetsAt, reset })
  assert.equal(resetText(w(today, 'ter. 0:00'), now), 'ter. 0:00')
  assert.equal(resetText(w(today), now), '16:47')
  assert.match(resetText(w(tuesday), now)!, /^ter\.? 00:00$/)
  assert.equal(resetText(w(friday), now), '25/12 11:47')
  assert.equal(resetText(w(null), now), null)
  assert.equal(freshness(provider([['5h', 1]], { updatedAt: now - 30_000 }), now), 'atualizado agora')
  assert.equal(freshness(provider([['5h', 1]], { updatedAt: now - 3 * 60_000 }), now), 'atualizado há 3 min')
  assert.equal(freshness(provider([['5h', 1]], { updatedAt: new Date(2026, 11, 18, 14, 5).getTime(), stale: true }), now), 'desatualizado desde 14:05')
})

test('chips de uso em inglês: porcentagem, reset, esgotado e idade da leitura', async () => {
  const { percent, windowLabel } = await import('../src/usage.ts')
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const tuesday = new Date(2026, 11, 22, 0, 0).getTime()
  const friday = new Date(2026, 11, 25, 11, 47).getTime()
  const w = (resetsAt: number | null, kind: '5h' | 'week' | 'month' = '5h', label: string | null = null) =>
    ({ kind, label, used: 1, resetsAt, reset: null })
  assert.equal(percent(4.9, 'en'), '4.9%')
  assert.equal(percent(4.9, 'pt-BR'), '4,9%')
  assert.equal(resetText(w(tuesday), now, 'en'), 'Tue 00:00')
  assert.equal(resetText(w(friday), now, 'en'), '12/25 11:47')
  assert.equal(chipLabel(provider([['month', 0], ['month', 4.9]], { provider: 'copilot' }), now, 'en'), 'month 4.9%')
  assert.equal(chipLabel(provider([['5h', 100, '16:47'], ['week', 16]], { provider: 'codex' }), now, 'en'), 'used up · back 16:47')
  assert.equal(freshness(provider([['5h', 1]], { updatedAt: now - 3 * 60_000 }), now, 'en'), 'updated 3 min ago')
  assert.equal(windowLabel(w(null, 'week'), 'en'), 'Week')
  assert.equal(windowLabel(w(null, 'week'), 'pt-BR'), 'Semana')
  assert.equal(windowLabel(w(null, 'month', 'Chat'), 'en'), 'Chat')
})

test('ritmo: marcador é a fração decorrida da janela, sem marcador no mensal nem sem reset', () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const H = 3_600_000
  const w = (kind: '5h' | 'week' | 'month', used: number, resetsAt: number | null) => ({ kind, label: null, used, reset: null, resetsAt })
  // 4 h restantes de uma janela de 5 h → 20% decorrido
  assert.equal(pace(w('5h', 35, now + 4 * H), now).mark, 20)
  // semana com 5 dias restantes → 2/7 decorridos
  assert.ok(Math.abs(pace(w('week', 15, now + 5 * 24 * H), now).mark! - 200 / 7) < 1e-9)
  // mensal: sem duração conhecida → sem marcador
  assert.equal(pace(w('month', 10, now + 10 * H), now).mark, null)
  // sem reset, ou reset já passado → sem marcador
  assert.equal(pace(w('5h', 10, null), now).mark, null)
  assert.equal(pace(w('5h', 10, now - 1), now).mark, null)
})

test('ritmo: acima do marcador vira alerta mesmo abaixo de 70%, e 100% é crítico', () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const H = 3_600_000
  const w = (used: number, resetsAt: number | null = now + 4 * H, kind: '5h' | 'week' | 'month' = '5h') =>
    ({ kind, label: null, used, reset: null, resetsAt })
  assert.equal(windowSeverity(w(35), now), 'warn') // marcador 20%
  assert.equal(windowSeverity(w(15), now), 'ok') // abaixo do marcador
  assert.equal(windowSeverity(w(100), now), 'crit')
  assert.equal(windowSeverity(w(75, null), now), 'warn') // sem marcador, regra de 70%
  assert.equal(windowSeverity(w(95), now), 'crit') // 90% continua crítico mesmo acima do ritmo
  assert.equal(windowSeverity(w(35, now + 4 * H, 'month'), now), 'ok') // mensal não tem ritmo
})

test('ritmo: o chip usa a pior janela, inclusive a que está acima do ritmo', () => {
  const now = new Date(2026, 11, 18, 15, 0).getTime()
  const H = 3_600_000
  const p = provider([['5h', 35, null, now + 4 * H], ['week', 10, null, null]])
  assert.equal(severity(p, now), 'warn')
  assert.equal(severity(provider([['5h', 15, null, now + 4 * H]]), now), 'ok')
})
