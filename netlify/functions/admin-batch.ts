import type { Config } from '@netlify/functions'
import { batchActionSchema } from '../../src/schemas/admin'
import { copyBatchSetup, createBatch, deleteBatch, reorderBatches, updateBatch } from '../utils/adminConfigService'
import { defineHandler, readJson } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { loadIdentityData } from '../utils/repositories/responseRepository'
import { getMasterStore } from '../utils/storage'

export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, batchActionSchema)
  const store = await getMasterStore()
  switch (input.action) {
    case 'create':
      return { ok: true, batch: await createBatch(store, input.data, input.copy_from) }
    case 'update':
      await updateBatch(store, input.batch_id, input.data)
      return { ok: true }
    case 'copy_setup':
      return { ok: true, ...(await copyBatchSetup(store, input.source_batch_id, input.target_batch_id)) }
    case 'delete': {
      const config = await requireConfig(store)
      const { submissions } = await loadIdentityData(store, config.questions)
      await deleteBatch(store, input.batch_id, submissions.some((s) => s.batch_id === input.batch_id))
      return { ok: true }
    }
    case 'reorder':
      await reorderBatches(store, input.ids)
      return { ok: true }
  }
})

export const config: Config = { path: '/api/admin-batch' }
