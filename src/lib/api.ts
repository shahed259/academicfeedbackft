/** Fetch wrapper for our Netlify Functions (/api/*). Never talks to Google directly. */

export interface ApiErrorBody {
  code: string
  message: string
  details?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = status
    this.code = body.code
    this.details = body.details
  }
}

type Listener = () => void
const unauthorizedListeners = new Set<Listener>()

/** Admin screens subscribe to redirect to /admin/login on 401. */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  admin?: boolean
  rawBody?: Blob
  signal?: AbortSignal
}

export async function api<T>(name: string, options: RequestOptions = {}): Promise<T> {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(options.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const url = `/api/${name}${params.size ? `?${params}` : ''}`
  const headers: Record<string, string> = { accept: 'application/json' }
  if (options.admin) headers['x-ft-admin'] = '1'
  let body: BodyInit | undefined
  if (options.rawBody) {
    body = options.rawBody
    headers['content-type'] = options.rawBody.type
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body)
    headers['content-type'] = 'application/json'
  }

  let res: Response
  try {
    res = await fetch(url, {
      method: options.method ?? (body ? 'POST' : 'GET'),
      headers,
      body,
      credentials: 'same-origin',
      signal: options.signal,
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। সংযোগ চেক করে আবার চেষ্টা করো। (Network error)',
    })
  }

  const text = await res.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    const errBody = (data as { error?: ApiErrorBody } | null)?.error ?? {
      code: 'HTTP_' + res.status,
      message: res.status >= 500 ? 'Server error. Please try again.' : 'Request failed.',
    }
    if (res.status === 401 && options.admin) unauthorizedListeners.forEach((l) => l())
    throw new ApiError(res.status, errBody)
  }
  return data as T
}

export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return fallback
}
