import type { Config } from '@netlify/functions'
import { settingsSchema } from '../../src/schemas/admin'
import { saveSettings } from '../utils/adminConfigService'
import { defineHandler, readJson } from '../utils/http'
import { getMasterStore } from '../utils/storage'

export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const settings = await readJson(req, settingsSchema)
  const store = await getMasterStore()
  await saveSettings(store, settings)
  return { ok: true, settings }
})

export const config: Config = { path: '/api/admin-settings' }
