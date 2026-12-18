import test from 'node:test'
import assert from 'node:assert/strict'
import { Auth, isSecureRequest, parseCookies, SESSION_COOKIE } from '../server/auth.ts'

test('auth: exige ADMIN_PASSWORD e valida senha corretamente', () => {
  assert.throws(() => new Auth(''), /ADMIN_PASSWORD/)
  const auth = new Auth('segredo-forte', 'chave-hmac-teste')
  assert.equal(auth.verifyPassword('segredo-forte'), true)
  assert.equal(auth.verifyPassword('segredo-errado'), false)
  assert.equal(auth.verifyPassword(''), false)
  assert.equal(auth.verifyPassword(null), false)
})

test('auth: token assinado valida sessão, detecta adulteração, expira e revoga no logout', () => {
  const auth = new Auth('senha', 'segredo-1', 1000)
  const other = new Auth('senha', 'segredo-2', 1000)
  const token = auth.createToken(100)
  const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}`

  assert.equal(auth.isAuthenticated(cookie, 500), true)
  assert.equal(auth.isAuthenticated(cookie, 1100), false, 'expirado')
  assert.equal(other.isAuthenticated(cookie, 500), false, 'assinatura de outro segredo')
  assert.equal(auth.isAuthenticated(`${SESSION_COOKIE}=${encodeURIComponent(token + 'x')}`, 500), false)

  auth.revoke(token, 500)
  assert.equal(auth.isAuthenticated(cookie, 500), false, 'revogado no logout')
})

test('auth: parseCookies tolera valores malformados e cookieHeader aplica flags de segurança', () => {
  assert.deepEqual(parseCookies('a=1; broken=%ZZ; b=ok'), { a: '1', b: 'ok' })
  const auth = new Auth('senha', 'segredo')
  const httpCookie = auth.cookieHeader('tok', false)
  const httpsCookie = auth.cookieHeader('tok', true)
  assert.match(httpCookie, /HttpOnly/)
  assert.match(httpCookie, /SameSite=Lax/)
  assert.doesNotMatch(httpCookie, /; Secure/)
  assert.match(httpsCookie, /; Secure/)
  assert.match(auth.clearCookieHeader(true), /Max-Age=0/)
  assert.equal(isSecureRequest({ headers: { 'x-forwarded-proto': 'https' } }), true)
  assert.equal(isSecureRequest({ headers: { origin: 'https://orcaoffice.mnunes.xyz' } }), true)
  assert.equal(isSecureRequest({ headers: { origin: 'http://127.0.0.1:4317' } }), false)
})

test('auth: limita tentativas falhas por cliente e libera após sucesso ou expiração da janela', () => {
  const auth = new Auth('senha', 'segredo')
  assert.equal(auth.rateLimitRetry('1.2.3.4', 0), 0)
  for (let i = 0; i < 4; i++) auth.recordFailure('1.2.3.4', 0)
  assert.equal(auth.rateLimitRetry('1.2.3.4', 1000), 0)
  auth.recordFailure('1.2.3.4', 1000)
  assert.ok(auth.rateLimitRetry('1.2.3.4', 2000) > 0)
  assert.equal(auth.rateLimitRetry('1.2.3.4', 61_000), 0)
  auth.recordFailure('5.6.7.8', 0)
  auth.clearFailures('5.6.7.8')
  assert.equal(auth.rateLimitRetry('5.6.7.8', 0), 0)
})
