/**
 * Admin authentication: scrypt password hash + HMAC-signed, HttpOnly session cookie.
 * No plain-text passwords are stored anywhere.
 *
 *   ADMIN_USERNAME          e.g. "admin"
 *   ADMIN_PASSWORD_HASH     output of `npm run hash-password`
 *   ADMIN_SESSION_SECRET    32+ random characters (`npm run generate-secret`)
 */
import { createHmac, scrypt as scryptCb, timingSafeEqual, randomBytes } from 'node:crypto'
import { promisify } from 'node:util'
import { env } from './env'
import { AppError } from './errors'

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number, options: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>

export const SESSION_COOKIE = 'ft_admin_session'
const SESSION_TTL_SECONDS = 12 * 60 * 60

export interface AdminSession {
  username: string
  iat: number
  exp: number
}

function sessionSecret(): string {
  const secret = env('ADMIN_SESSION_SECRET')
  if (secret.length < 32) {
    throw new AppError('INTERNAL', 'Admin login is not configured. Set ADMIN_SESSION_SECRET (32+ characters).', undefined, 503)
  }
  return secret
}

export function authConfigured(): boolean {
  return Boolean(env('ADMIN_PASSWORD_HASH')) && env('ADMIN_SESSION_SECRET').length >= 32
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab)
    return false
  }
  return timingSafeEqual(ab, bb)
}

/** Format: scrypt:N:r:p:<salt base64url>:<hash base64url>  (no `$`, so .env files never expand it) */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, n, r, p, saltB64, hashB64] = parts
  const expected = Buffer.from(hashB64, 'base64url')
  const derived = await scrypt(password, Buffer.from(saltB64, 'base64url'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 256 * 1024 * 1024,
  })
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const N = 16384
  const r = 8
  const p = 1
  const hash = await scrypt(password, salt, 64, { N, r, p, maxmem: 256 * 1024 * 1024 })
  return `scrypt:${N}:${r}:${p}:${salt.toString('base64url')}:${hash.toString('base64url')}`
}

export async function checkCredentials(username: string, password: string): Promise<boolean> {
  const storedHash = env('ADMIN_PASSWORD_HASH')
  if (!storedHash || !authConfigured()) {
    throw new AppError(
      'INTERNAL',
      'Admin login is not configured yet. Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET.',
      undefined,
      503,
    )
  }
  const expectedUser = env('ADMIN_USERNAME') || 'admin'
  const userOk = safeEqual(username.trim().toLowerCase(), expectedUser.toLowerCase())
  const passOk = await verifyPassword(password, storedHash)
  return userOk && passOk
}

function sign(payload: string): string {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url')
}

export function createSessionToken(username: string): string {
  const now = Math.floor(Date.now() / 1000)
  const session: AdminSession = { username, iat: now, exp: now + SESSION_TTL_SECONDS }
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifySessionToken(token: string): AdminSession | null {
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  if (!safeEqual(signature, sign(payload))) return null
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AdminSession
    if (typeof session.exp !== 'number' || session.exp < Math.floor(Date.now() / 1000)) return null
    return session
  } catch {
    return null
  }
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get('cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return null
}

export function getSession(req: Request): AdminSession | null {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token || !authConfigured()) return null
  return verifySessionToken(token)
}

function secureFlag(req: Request): string {
  const url = new URL(req.url)
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
  return local ? '' : '; Secure'
}

export function sessionCookie(req: Request, token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secureFlag(req)}`
}

export function clearSessionCookie(req: Request): string {
  return `${SESSION_COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secureFlag(req)}`
}
