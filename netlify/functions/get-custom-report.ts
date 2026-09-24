import type { Config } from '@netlify/functions'
import { parseReportFilter } from '../../src/schemas/admin'
import { defineHandler } from '../utils/http'
import { buildCustomReport, loadReportInput } from '../utils/reportService'

/** Admin — Custom report: batch, course, teacher, dates, rating range, pace, improvement reason */
export default defineHandler({ methods: ['GET'], admin: true }, async ({ url }) => {
  const filter = parseReportFilter(url.searchParams)
  return buildCustomReport(await loadReportInput(), filter)
})

export const config: Config = { path: '/api/get-custom-report' }
