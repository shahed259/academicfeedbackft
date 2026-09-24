import type { Config } from '@netlify/functions'
import { parseReportFilter } from '../../src/schemas/admin'
import { defineHandler } from '../utils/http'
import { buildBatchReport, loadReportInput } from '../utils/reportService'

/** Admin — Batch report: ?batch_id&from&to */
export default defineHandler({ methods: ['GET'], admin: true }, async ({ url }) => {
  const filter = parseReportFilter(url.searchParams)
  return buildBatchReport(await loadReportInput(), filter)
})

export const config: Config = { path: '/api/get-batch-report' }
