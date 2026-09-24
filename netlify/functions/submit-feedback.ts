import type { Config } from '@netlify/functions'
import type { SubmissionPayload } from '../../src/types'
import { submissionPayloadSchema } from '../../src/schemas/submission'
import { env } from '../utils/env'
import { defineHandler, json, readJson } from '../utils/http'
import { processSubmission } from '../utils/submissionService'

// Generous per-IP limit: many students share one IP behind school Wi-Fi / mobile carrier NAT.
const perMinute = Number(env('SUBMIT_RATE_LIMIT_PER_MINUTE')) || 20

/** Public: validates and stores one student's feedback in Google Sheets. */
export default defineHandler({ methods: ['POST'], rateLimitPerMinute: perMinute }, async ({ req }) => {
  const payload = (await readJson(req, submissionPayloadSchema, 200 * 1024)) as SubmissionPayload
  const result = await processSubmission(payload, { userAgent: req.headers.get('user-agent') ?? '' })
  return json(result, { status: 201 })
})

export const config: Config = { path: '/api/submit-feedback' }
