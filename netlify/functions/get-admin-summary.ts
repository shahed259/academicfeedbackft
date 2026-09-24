import type { Config } from '@netlify/functions'
import { defineHandler } from '../utils/http'
import { buildAdminSummary, loadReportInput } from '../utils/reportService'

/** Admin dashboard overview: summary cards + chart data. */
export default defineHandler({ methods: ['GET'], admin: true }, async () => buildAdminSummary(await loadReportInput()))

export const config: Config = { path: '/api/get-admin-summary' }
