import type { Config } from '@netlify/functions'
import { z } from 'zod'
import { runBudgeted, syncCourseSheetById } from '../utils/courseSheetService'
import { defineHandler, readJson } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { getMasterStore } from '../utils/storage'

const schema = z.object({
  course_id: z.string().min(1).max(80).optional(),
  course_ids: z.array(z.string().min(1).max(80)).max(100).optional(),
})

/** Admin: re-sync course sheet(s) from the master spreadsheet (replace, never append duplicates). */
export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, schema)
  if (input.course_id) return { results: [await syncCourseSheetById(input.course_id)], pending: [] }
  const config = await requireConfig(await getMasterStore(), { fresh: true })
  const ids = input.course_ids ?? config.courses.filter((c) => c.sheet_id).map((c) => c.course_id)
  return runBudgeted(ids, syncCourseSheetById)
})

export const config: Config = { path: '/api/sync-course-sheet' }
