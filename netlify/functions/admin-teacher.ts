import type { Config } from '@netlify/functions'
import { teacherActionSchema } from '../../src/schemas/admin'
import { createTeacher, deleteTeacher, patchTeacher, reorderTeachers, updateTeacher } from '../utils/adminConfigService'
import { defineHandler, readJson } from '../utils/http'
import { getMasterStore } from '../utils/storage'

export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, teacherActionSchema)
  const store = await getMasterStore()
  switch (input.action) {
    case 'create':
      return { ok: true, teacher: await createTeacher(store, input.data) }
    case 'update':
      return { ok: true, teacher: await updateTeacher(store, input.teacher_id, input.data) }
    case 'patch':
      await patchTeacher(store, input.teacher_id, input.data)
      return { ok: true }
    case 'delete':
      await deleteTeacher(store, input.teacher_id)
      return { ok: true }
    case 'reorder':
      await reorderTeachers(store, input.ids)
      return { ok: true }
  }
})

export const config: Config = { path: '/api/admin-teacher' }
