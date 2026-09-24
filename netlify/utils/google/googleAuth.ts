/**
 * Google OAuth2 access tokens without the heavy `googleapis` package.
 * Supports a service account (JWT bearer, RS256) or a user OAuth refresh token.
 */
import { createSign } from 'node:crypto'
import { env, googleAuthMode, googlePrivateKey } from '../env'
import { AppError } from '../errors'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPES = ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive']

let cached: { token: string; expiresAt: number } | null = null

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url')
}

function serviceAccountAssertion(): string {
  const email = env('GOOGLE_CLIENT_EMAIL')
  const key = googlePrivateKey()
  if (!email || !key.includes('PRIVATE KEY')) {
    throw new AppError('GOOGLE_NOT_CONFIGURED', 'Google service account is not configured (GOOGLE_CLIENT_EMAIL / GOOGLE_PRIVATE_KEY).')
  }
  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64url(
    JSON.stringify({ iss: email, scope: SCOPES.join(' '), aud: TOKEN_URL, iat: now, exp: now + 3600 }),
  )
  const signer = createSign('RSA-SHA256')
  signer.update(`${header}.${claims}`)
  let signature: string
  try {
    signature = signer.sign(key).toString('base64url')
  } catch {
    throw new AppError('GOOGLE_NOT_CONFIGURED', 'GOOGLE_PRIVATE_KEY could not be parsed. Paste the full key including BEGIN/END lines.')
  }
  return `${header}.${claims}.${signature}`
}

async function requestToken(body: URLSearchParams): Promise<{ access_token: string; expires_in: number }> {
  let res: Response
  try {
    res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    })
  } catch {
    throw new AppError('GOOGLE_UNAVAILABLE', 'Could not reach Google. Please try again.')
  }
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    console.error('[google auth]', res.status, data.error, data.error_description)
    throw new AppError('GOOGLE_NOT_CONFIGURED', `Google authentication failed (${data.error ?? res.status}). Check the Google credentials.`)
  }
  return { access_token: data.access_token, expires_in: data.expires_in ?? 3600 }
}

export async function getAccessToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cached && cached.expiresAt > Date.now() + 60_000) return cached.token
  const mode = googleAuthMode()
  let result: { access_token: string; expires_in: number }
  if (mode === 'oauth') {
    result = await requestToken(
      new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: env('GOOGLE_OAUTH_CLIENT_ID'),
        client_secret: env('GOOGLE_OAUTH_CLIENT_SECRET'),
        refresh_token: env('GOOGLE_OAUTH_REFRESH_TOKEN'),
      }),
    )
  } else if (mode === 'service_account') {
    result = await requestToken(
      new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: serviceAccountAssertion() }),
    )
  } else {
    throw new AppError('GOOGLE_NOT_CONFIGURED', 'Google Sheets is not configured. Add the Google environment variables.')
  }
  cached = { token: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 }
  return cached.token
}

/** Authorized fetch against Google REST APIs with retry on 429/5xx and one token refresh on 401. */
export async function googleFetch<T>(url: string, init: RequestInit = {}, attempt = 0): Promise<T> {
  const token = await getAccessToken()
  let res: Response
  try {
    res = await fetch(url, {
      ...init,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
    })
  } catch {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt))
      return googleFetch<T>(url, init, attempt + 1)
    }
    throw new AppError('GOOGLE_UNAVAILABLE', 'Google Sheets is not reachable right now. Please try again.')
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  }

  const body = (await res.json().catch(() => ({}))) as {
    error?: { message?: string; status?: string; errors?: Array<{ reason?: string }> }
  }
  const message = body.error?.message ?? res.statusText
  const reason = body.error?.errors?.[0]?.reason ?? body.error?.status ?? ''

  if (res.status === 401 && attempt === 0) {
    cached = null
    return googleFetch<T>(url, init, attempt + 1)
  }
  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 250))
    return googleFetch<T>(url, init, attempt + 1)
  }

  console.error('[google api]', res.status, reason, message, url.replace(/key=[^&]+/, 'key=***'))
  if (reason === 'storageQuotaExceeded' || /storage quota/i.test(message)) {
    throw new AppError(
      'GOOGLE_PERMISSION',
      'Google Drive refused to create the file: the service account has no storage quota. Use a Shared Drive folder (GOOGLE_DRIVE_FOLDER_ID) or OAuth credentials — see README › Troubleshooting.',
    )
  }
  if (res.status === 403 || res.status === 404) {
    const who = env('GOOGLE_CLIENT_EMAIL')
    throw new AppError(
      'GOOGLE_PERMISSION',
      res.status === 404
        ? 'Google file or folder not found. Check the ID and that it is shared with the service account.'
        : `Google denied access. Share the spreadsheet/folder with ${who || 'the service account'} as Editor. (${message})`,
    )
  }
  if (res.status === 400) {
    throw new AppError('GOOGLE_UNAVAILABLE', `Google Sheets rejected the request: ${message}`)
  }
  throw new AppError('GOOGLE_UNAVAILABLE', 'Google Sheets is unavailable right now. Please try again shortly.')
}
