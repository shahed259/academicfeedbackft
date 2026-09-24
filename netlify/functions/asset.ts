import type { Config } from '@netlify/functions'
import { blobStore } from '../utils/blobService'
import { AppError } from '../utils/errors'
import { defineHandler } from '../utils/http'

/** Public: serves uploaded images (teacher photos, logo). Keys are random and immutable. */
export default defineHandler({ methods: ['GET'] }, async ({ url }) => {
  const key = url.searchParams.get('key') ?? ''
  if (!/^(teachers|logo)\/[a-z0-9-]+\.(webp|png|jpg)$/.test(key)) throw new AppError('NOT_FOUND', 'Not found.')
  const blob = await blobStore('ft-assets').get(key)
  if (!blob) throw new AppError('NOT_FOUND', 'Not found.')
  return new Response(blob.data, {
    headers: {
      'content-type': blob.contentType,
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  })
})

export const config: Config = { path: '/api/asset' }
