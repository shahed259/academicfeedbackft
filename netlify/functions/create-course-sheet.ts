import type { Config } from '@netlify/functions'
import { z } from 'zod'
import { createCourseSheet } from '../utils/courseSheetService'
import { defineHandler, readJson } from '../utils/http'

const schema = z.object({ course_id: z.string().min(1).max(80), force: z.boolean().optional() })

/** Admin: create a dedicated Google Spreadsheet for one course (never duplicates silently). */
export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const { course_id, force } = await readJson(req, schema)
  return createCourseSheet(course_id, { force })
})

export const config: Config = { path: '/api/create-course-sheet' }
