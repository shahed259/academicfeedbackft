import type { Config } from '@netlify/functions'
import { randomId } from '../../src/lib/core/strings'
import { blobStore } from '../utils/blobService'
import { AppError } from '../utils/errors'
import { defineHandler } from '../utils/http'

const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }
const MAX_BYTES = 1_500_000

/** Admin: upload a teacher photo or logo (raw image body, resized in the browser first). */
export default defineHandler({ methods: ['POST'], admin: true }, async ({ req, url }) => {
  const kind = url.searchParams.get('kind') === 'logo' ? 'logo' : 'teachers'
  const type = (req.headers.get('content-type') ?? '').split(';')[0].trim()
  const ext = TYPES[type]
  if (!ext) throw new AppError('VALIDATION', 'Upload a PNG, JPEG or WebP image.')
  const data = await req.arrayBuffer()
  if (!data.byteLength) throw new AppError('VALIDATION', 'The file is empty.')
  if (data.byteLength > MAX_BYTES) throw new AppError('PAYLOAD_TOO_LARGE', 'Image is too large (max 1.5 MB).')
  const key = `${kind}/${Date.now().toString(36)}-${randomId('', 8)}.${ext}`
  await blobStore('ft-assets').set(key, data, type)
  return { ok: true, url: `/api/asset?key=${encodeURIComponent(key)}` }
})

export const config: Config = { path: '/api/admin-upload' }
