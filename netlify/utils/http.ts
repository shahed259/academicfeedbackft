/** Request/response helpers and a small handler wrapper for Netlify Functions (v2). */
import type { ZodType, ZodTypeDef } from 'zod'
import { ZodError } from 'zod'
import { getSession, type AdminSession } from './auth'
import { AppError, isAppError } from './errors'
import { rateLimit } from './rateLimit'

export interface HandlerContext {
  req: Request
  url: URL
  ip: string
  session: AdminSession | null
}

type NetlifyLikeContext = { ip?: string } | undefined

interface HandlerOptions {
  methods: string[]
  /** Require a valid admin session. */
  admin?: boolean
  /** Requests per minute per IP (best effort). */
  rateLimitPerMinute?: number
}

const BASE_HEADERS: Record<string, string> = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
}

export function json(data: unknown, init: { status?: number; headers?: Record<string, string>; cookies?: string[] } = {}): Response {
  const headers = new Headers({ ...BASE_HEADERS, ...(init.headers ?? {}) })
  for (const c of init.cookies ?? []) headers.append('set-cookie', c)
  return new Response(JSON.stringify(data), { status: init.status ?? 200, headers })
}

export function errorResponse(error: unknown): Response {
  if (isAppError(error)) {
    return json({ error: { code: error.code, message: error.message, details: error.details } }, { status: error.status })
  }
  if (error instanceof ZodError) {
    return json(
      {
        error: {
          code: 'VALIDATION',
          message: error.issues[0]?.message ?? 'Invalid request',
          details: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      },
      { status: 422 },
    )
  }
  console.error('[function error]', error)
  return json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } }, { status: 500 })
}

export async function readJson<T>(req: Request, schema: ZodType<T, ZodTypeDef, unknown>, maxBytes = 256 * 1024): Promise<T> {
  const length = Number(req.headers.get('content-length') ?? 0)
  if (length > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE', 'Request is too large.')
  const text = await req.text()
  if (text.length > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE', 'Request is too large.')
  let body: unknown
  try {
    body = JSON.parse(text || '{}')
  } catch {
    throw new AppError('BAD_REQUEST', 'Invalid JSON body.')
  }
  return schema.parse(body)
}

export function clientIp(req: Request, context: NetlifyLikeContext): string {
  return (
    context?.ip ||
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown'
  )
}

export function defineHandler(options: HandlerOptions, fn: (ctx: HandlerContext) => Promise<Response | unknown>) {
  return async (req: Request, context?: NetlifyLikeContext): Promise<Response> => {
    try {
      if (!options.methods.includes(req.method)) {
        throw new AppError('METHOD_NOT_ALLOWED', 'Method not allowed.')
      }
      const ip = clientIp(req, context)
      if (options.rateLimitPerMinute) {
        const rl = rateLimit(`${new URL(req.url).pathname}:${ip}`, options.rateLimitPerMinute, 60_000)
        if (!rl.ok) throw new AppError('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.', { retryAfter: rl.retryAfter })
      }
      const session = getSession(req)
      if (options.admin) {
        if (!session) throw new AppError('UNAUTHORIZED', 'Your session has expired. Please sign in again.')
        // CSRF defence in depth: SameSite=Strict cookie + a custom header that
        // cross-site forms cannot set without a CORS preflight (which we never allow).
        if (req.method !== 'GET' && req.headers.get('x-ft-admin') !== '1') {
          throw new AppError('FORBIDDEN', 'Missing admin request header.')
        }
      }
      const result = await fn({ req, url: new URL(req.url), ip, session })
      return result instanceof Response ? result : json(result)
    } catch (error) {
      return errorResponse(error)
    }
  }
}
