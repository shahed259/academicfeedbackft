import type { Config } from '@netlify/functions'
import { sheetMasterActionSchema } from '../../src/schemas/admin'
import { DEFAULT_TIMEZONE } from '../../src/lib/core/constants'
import { driveFolderFromEnv } from '../utils/env'
import { AppError, isAppError } from '../utils/errors'
import { defineHandler, readJson } from '../utils/http'
import { invalidateConfig, loadConfig, type ConfigSnapshot } from '../utils/repositories/configRepository'
import { ALL_TABS } from '../utils/schema'
import { initializeMaster } from '../utils/seedService'
import {
  getBackend,
  getMasterStore,
  getStorageStatus,
  masterStoreFor,
  parseSpreadsheetId,
  resolveMasterId,
  setMasterId,
  spreadsheetUrl,
} from '../utils/storage'

async function tryConfig(): Promise<ConfigSnapshot | null> {
  try {
    const config = await loadConfig(await getMasterStore(), { fresh: true })
    return config.initialized ? config : null
  } catch {
    return null
  }
}

/**
 * GET  → Google connection status + per-course form/sheet status
 * POST { action: create-master | connect-master | disconnect-master | initialize | test }
 */
export default defineHandler({ methods: ['GET', 'POST'], admin: true }, async ({ req }) => {
  if (req.method === 'GET') {
    const config = await tryConfig()
    const status = await getStorageStatus(config?.settings.google.driveFolderId ?? '')
    return {
      status,
      courses: (config?.courses ?? []).map((c) => ({
        course_id: c.course_id,
        course_name: c.course_name,
        active: c.active,
        slug: c.custom_form_slug,
        form_enabled: c.form_enabled,
        sheet_id: c.sheet_id,
        sheet_url: c.sheet_url || spreadsheetUrl(c.sheet_id),
        sheet_synced_at: c.sheet_synced_at,
      })),
    }
  }

  const input = await readJson(req, sheetMasterActionSchema)
  switch (input.action) {
    case 'create-master': {
      const backend = getBackend()
      if (backend.kind === 'local') throw new AppError('CONFLICT', 'The local development store is already active — nothing to create.')
      const config = await tryConfig()
      const folderId = config?.settings.google.driveFolderId || driveFolderFromEnv()
      const created = await backend.create(
        input.title || 'SSC Academic Feedback — Master',
        ALL_TABS,
        folderId,
        config?.settings.form.timezone ?? DEFAULT_TIMEZONE,
      )
      await setMasterId(created.id)
      const result = await initializeMaster(masterStoreFor(created.id))
      return { ok: true, spreadsheet_id: created.id, url: created.url, ...result }
    }
    case 'connect-master': {
      const backend = getBackend()
      if (backend.kind === 'local') throw new AppError('CONFLICT', 'Connecting a Google Sheet requires the Google adapter (set Google credentials).')
      const id = parseSpreadsheetId(input.spreadsheet)
      const meta = await backend.meta(id, true) // verifies access
      await setMasterId(id)
      invalidateConfig()
      const result = await initializeMaster(masterStoreFor(id))
      return { ok: true, spreadsheet_id: id, url: meta.url, title: meta.title, ...result }
    }
    case 'disconnect-master': {
      await setMasterId(null)
      invalidateConfig()
      const next = await resolveMasterId()
      return { ok: true, fallback: next.source }
    }
    case 'initialize': {
      const result = await initializeMaster(await getMasterStore())
      return { ok: true, ...result }
    }
    case 'test': {
      try {
        const store = await getMasterStore()
        const started = Date.now()
        await store.backend.readHeaders(store.spreadsheetId, [ALL_TABS[0]])
        return { ok: true, message: `Connected — read test succeeded in ${Date.now() - started} ms.` }
      } catch (error) {
        return { ok: false, message: isAppError(error) ? error.message : 'Connection test failed.' }
      }
    }
  }
})

export const config: Config = { path: '/api/admin-sheets' }
