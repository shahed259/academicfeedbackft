import type { Config } from '@netlify/functions'
import { defineHandler, json } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { toPublicConfig } from '../utils/publicConfig'
import { getMasterStore } from '../utils/storage'

/** Public: everything the student form needs (active entities + public settings). */
export default defineHandler({ methods: ['GET'], rateLimitPerMinute: 120 }, async () => {
  const store = await getMasterStore()
  const config = await requireConfig(store)
  return json(toPublicConfig(config), {
    headers: {
      'cache-control': 'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control': 'public, s-maxage=15, stale-while-revalidate=60',
    },
  })
})

export const config: Config = { path: '/api/get-form-config' }
