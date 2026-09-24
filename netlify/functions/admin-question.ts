import type { Config } from '@netlify/functions'
import { questionActionSchema } from '../../src/schemas/admin'
import {
  createQuestion,
  deleteQuestion,
  patchQuestion,
  reorderQuestions,
  restoreDefaultQuestions,
  updateQuestion,
} from '../utils/adminConfigService'
import { defineHandler, readJson } from '../utils/http'
import { getMasterStore } from '../utils/storage'

export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, questionActionSchema)
  const store = await getMasterStore()
  switch (input.action) {
    case 'create':
      return { ok: true, question: await createQuestion(store, input.data) }
    case 'update':
      return { ok: true, question: await updateQuestion(store, input.question_id, input.data) }
    case 'patch':
      await patchQuestion(store, input.question_id, input.data)
      return { ok: true }
    case 'delete':
      await deleteQuestion(store, input.question_id)
      return { ok: true }
    case 'reorder':
      await reorderQuestions(store, input.scope, input.ids)
      return { ok: true }
    case 'restore_defaults':
      return { ok: true, ...(await restoreDefaultQuestions(store, input.scope)) }
  }
})

export const config: Config = { path: '/api/admin-question' }
