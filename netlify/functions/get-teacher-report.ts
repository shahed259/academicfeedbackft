import type { Config } from '@netlify/functions'
import { parseReportFilter } from '../../src/schemas/admin'
import { defineHandler } from '../utils/http'
import { buildTeacherReport, loadReportInput } from '../utils/reportService'

/** Admin — Teacher report: ?teacher_id&course_id&batch_id&from&to */
export default defineHandler({ methods: ['GET'], admin: true }, async ({ url }) => {
  const filter = parseReportFilter(url.searchParams)
  return buildTeacherReport(await loadReportInput(), filter)
})

export const config: Config = { path: '/api/get-teacher-report' }
