import type { Config } from '@netlify/functions'
import { loginSchema } from '../../src/schemas/admin'
import { authConfigured, checkCredentials, clearSessionCookie, createSessionToken, sessionCookie } from '../utils/auth'
import { env } from '../utils/env'
import { AppError } from '../utils/errors'
import { defineHandler, json, readJson } from '../utils/http'
import { rateLimit } from '../utils/rateLimit'

/**
 * GET  → current session ({ authenticated, username })
 * POST ?action=login  { username, password }
 * POST ?action=logout
 */
export default defineHandler({ methods: ['GET', 'POST'] }, async ({ req, url, ip, session }) => {
  if (req.method === 'GET') {
    return { authenticated: Boolean(session), username: session?.username ?? null, configured: authConfigured() }
  }
  const action = url.searchParams.get('action')
  if (action === 'logout') {
    return json({ ok: true }, { cookies: [clearSessionCookie(req)] })
  }
  if (action !== 'login') throw new AppError('BAD_REQUEST', 'Unknown action.')

  const limit = rateLimit(`login:${ip}`, 8, 15 * 60_000)
  if (!limit.ok) throw new AppError('RATE_LIMITED', `Too many login attempts. Try again in ${Math.ceil(limit.retryAfter / 60)} minutes.`)
  const { username, password } = await readJson(req, loginSchema, 4096)
  if (!(await checkCredentials(username, password))) {
    throw new AppError('UNAUTHORIZED', 'Incorrect username or password.')
  }
  const name = env('ADMIN_USERNAME') || 'admin'
  return json({ authenticated: true, username: name }, { cookies: [sessionCookie(req, createSessionToken(name))] })
})

export const config: Config = { path: '/api/admin-auth' }
