/** Environment access. Secrets are only ever read here, on the server. */
import type { StorageKind } from '../../src/types'
import { AppError } from './errors'

export function env(name: string): string {
  return (process.env[name] ?? '').trim()
}

/** True under `npm run dev` (Vite plugin) or `netlify dev`. */
export function isLocalDev(): boolean {
  return process.env.FT_LOCAL_DEV === '1' || process.env.NETLIFY_DEV === 'true'
}

export function googlePrivateKey(): string {
  let key = env('GOOGLE_PRIVATE_KEY')
  if (!key && env('GOOGLE_PRIVATE_KEY_BASE64')) {
    key = Buffer.from(env('GOOGLE_PRIVATE_KEY_BASE64'), 'base64').toString('utf8')
  }
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1)
  return key.replace(/\\n/g, '\n')
}

export type GoogleAuthMode = 'service_account' | 'oauth' | 'none'

export function googleAuthMode(): GoogleAuthMode {
  if (env('GOOGLE_OAUTH_CLIENT_ID') && env('GOOGLE_OAUTH_CLIENT_SECRET') && env('GOOGLE_OAUTH_REFRESH_TOKEN')) return 'oauth'
  if (env('GOOGLE_CLIENT_EMAIL') && googlePrivateKey()) return 'service_account'
  return 'none'
}

/**
 * Which storage adapter to use.
 * - `google` (production): Google Sheets via the service layer.
 * - `local` (development only): JSON files in `.data/`, same code paths above the storage layer.
 */
export function storageAdapter(): StorageKind {
  const explicit = env('STORAGE_ADAPTER').toLowerCase()
  if (explicit === 'local') {
    if (!isLocalDev()) {
      throw new AppError(
        'GOOGLE_NOT_CONFIGURED',
        'STORAGE_ADAPTER=local is only allowed in local development. Configure Google Sheets for production.',
      )
    }
    return 'local'
  }
  if (explicit === 'google') return 'google'
  if (googleAuthMode() !== 'none') return 'google'
  return isLocalDev() ? 'local' : 'google'
}

export function driveFolderFromEnv(): string {
  return env('GOOGLE_DRIVE_FOLDER_ID')
}
