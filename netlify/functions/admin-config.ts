import type { Config } from '@netlify/functions'
import { toAdminConfig } from '../utils/adminConfigService'
import { defineHandler } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { getMasterStore } from '../utils/storage'

/** Admin: full configuration (batches, courses, teachers, assignments, questions, settings). */
export default defineHandler({ methods: ['GET'], admin: true }, async ({ url }) => {
  const store = await getMasterStore()
  const config = await requireConfig(store, { fresh: url.searchParams.get('fresh') === '1' })
  return toAdminConfig(config)
})

export const config: Config = { path: '/api/admin-config' }
