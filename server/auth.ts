import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

export const SESSION_COOKIE = 'orca_office_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const RATE_WINDOW_MS = 60_000
const RATE_MAX_FAILS = 5

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) {
      try {
        out[key] = decodeURIComponent(val)
      } catch {
        continue
      }
    }
  }
  return out
}

export function isSecureRequest(req: Pick<IncomingMessage, 'headers'> & { secure?: boolean }): boolean {
  if (req.secure) return true
  const proto = req.headers['x-forwarded-proto']
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') return true
  const origin = req.headers.origin
  return typeof origin === 'string' && origin.toLowerCase().startsWith('https://')
}

export function clientKey(req: Pick<IncomingMessage, 'headers' | 'socket'>): string {
  const remote = req.socket.remoteAddress || 'unknown'
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1'
  const cf = req.headers['cf-connecting-ip']
  return isLoopback && typeof cf === 'string' && cf.trim() ? cf.trim() : remote
}

export class Auth {
  private readonly salt = randomBytes(16)
  private readonly passwordHash: Buffer
  private readonly secret: Buffer
  private readonly revoked = new Map<string, number>()
  private readonly attempts = new Map<string, { count: number; resetAt: number }>()
  readonly ttlMs: number

  constructor(
    password: string,
    secret?: string,
    ttlMs = SESSION_TTL_MS,
  ) {
    if (!password) throw new Error('Defina ADMIN_PASSWORD no arquivo .env para iniciar o servidor.')
    this.passwordHash = scryptSync(password, this.salt, 32)
    this.secret = secret ? Buffer.from(secret, 'utf8') : randomBytes(32)
    this.ttlMs = ttlMs
  }

  verifyPassword(candidate: unknown): boolean {
    if (typeof candidate !== 'string' || !candidate) return false
    const derived = scryptSync(candidate, this.salt, 32)
    return timingSafeEqual(derived, this.passwordHash)
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url')
  }

  createToken(now = Date.now()): string {
    const exp = now + this.ttlMs
    const nonce = randomBytes(18).toString('base64url')
    const payload = `${exp}.${nonce}`
    return `${payload}.${this.sign(payload)}`
  }

  private prune(now: number) {
    for (const [k, exp] of this.revoked) if (exp <= now) this.revoked.delete(k)
    for (const [k, rec] of this.attempts) if (rec.resetAt <= now) this.attempts.delete(k)
  }

  verifyToken(token: string | undefined, now = Date.now()): boolean {
    if (!token) return false
    const parts = token.split('.')
    if (parts.length !== 3) return false
    const [expStr, nonce, sig] = parts
    const exp = Number(expStr)
    if (!Number.isFinite(exp) || exp <= now || !nonce || !sig) return false
    const expected = Buffer.from(this.sign(`${expStr}.${nonce}`), 'utf8')
    const received = Buffer.from(sig, 'utf8')
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return false
    this.prune(now)
    return !this.revoked.has(nonce)
  }

  revoke(token: string | undefined, now = Date.now()) {
    if (!token) return
    const parts = token.split('.')
    if (parts.length !== 3) return
    const exp = Number(parts[0])
    const nonce = parts[1]
    if (Number.isFinite(exp) && exp > now && nonce) {
      this.prune(now)
      this.revoked.set(nonce, exp)
    }
  }

  isAuthenticated(cookieHeader: string | undefined, now = Date.now()): boolean {
    return this.verifyToken(parseCookies(cookieHeader)[SESSION_COOKIE], now)
  }

  cookieHeader(token: string, secure: boolean): string {
    const maxAge = Math.floor(this.ttlMs / 1000)
    return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
  }

  clearCookieHeader(secure: boolean): string {
    return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`
  }

  /** Returns seconds left to wait when blocked, or 0 if login attempt is allowed. */
  rateLimitRetry(key: string, now = Date.now()): number {
    this.prune(now)
    const rec = this.attempts.get(key)
    if (!rec || rec.count < RATE_MAX_FAILS) return 0
    return Math.max(1, Math.ceil((rec.resetAt - now) / 1000))
  }

  recordFailure(key: string, now = Date.now()) {
    this.prune(now)
    const rec = this.attempts.get(key)
    if (!rec) {
      this.attempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS })
      return
    }
    rec.count++
  }

  clearFailures(key: string) {
    this.attempts.delete(key)
  }
}
