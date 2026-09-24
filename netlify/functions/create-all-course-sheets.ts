import type { Config } from '@netlify/functions'
import { z } from 'zod'
import { createCourseSheet, runBudgeted } from '../utils/courseSheetService'
import { defineHandler, readJson } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { getMasterStore } from '../utils/storage'

const schema = z.object({ course_ids: z.array(z.string().min(1).max(80)).max(100).optional() })

/**
 * Admin: create separate sheets for all ACTIVE courses. Courses that already
 * have a sheet are reported as "exists" (not duplicated). Work is time-boxed;
 * the response lists `pending` ids for the client to continue with.
 */
export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, schema)
  const config = await requireConfig(await getMasterStore(), { fresh: true })
  const ids = input.course_ids ?? config.courses.filter((c) => c.active).map((c) => c.course_id)
  return runBudgeted(ids, (id) => createCourseSheet(id))
})

export const config: Config = { path: '/api/create-all-course-sheets' }
