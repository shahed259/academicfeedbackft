import type { Config } from '@netlify/functions'
import type { ResponseListItem } from '../../src/types'
import { responseActionSchema } from '../../src/schemas/admin'
import { CORE_KEYS } from '../../src/lib/core/constants'
import { inDayRange } from '../../src/lib/core/dates'
import { sanitizeText, toAsciiDigits } from '../../src/lib/core/strings'
import { AppError } from '../utils/errors'
import { defineHandler, readJson } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { loadResponses } from '../utils/repositories/responseRepository'
import { TABS } from '../utils/schema'
import type { Row } from '../utils/tableStore'
import { getMasterStore } from '../utils/storage'

/**
 * GET  ?batch_id&course_id&from&to&status&q&page&page_size → paged submissions (newest first)
 * POST { action: void | restore | note, submission_id, note? }
 */
export default defineHandler({ methods: ['GET', 'POST'], admin: true }, async ({ req, url }) => {
  const store = await getMasterStore()
  const config = await requireConfig(store)
  const data = await loadResponses(store, config.questions)

  if (req.method === 'POST') {
    const input = await readJson(req, responseActionSchema)
    const sub = data.submissions.find((s) => s.submission_id === input.submission_id)
    if (!sub) throw new AppError('NOT_FOUND', 'Response not found.')
    const patch: Row =
      input.action === 'note'
        ? { admin_notes_optional: sanitizeText(input.note ?? '', 1000, true) }
        : { status: input.action === 'void' ? 'void' : 'submitted' }
    await store.commit([{ type: 'update', tab: TABS.submissions, rowIndex: sub.__row, patch }])
    return { ok: true }
  }

  const p = url.searchParams
  const tz = config.settings.form.timezone
  const q = toAsciiDigits(p.get('q') ?? '').toLowerCase().trim()
  const studentById = new Map(data.students.map((s) => [s.student_uuid, s]))
  const courseName = new Map(config.courses.map((c) => [c.course_id, c.course_name]))
  const programRating = new Map(
    data.overall.map((o) => [o.submission_id, typeof o.answers[CORE_KEYS.programOverall] === 'number' ? (o.answers[CORE_KEYS.programOverall] as number) : null]),
  )

  const filtered = data.submissions
    .filter((s) => !p.get('batch_id') || s.batch_id === p.get('batch_id'))
    .filter((s) => !p.get('course_id') || s.selected_course_ids.includes(p.get('course_id')!))
    .filter((s) => !p.get('status') || s.status === p.get('status'))
    .filter((s) => inDayRange(s.submitted_at, p.get('from') || undefined, p.get('to') || undefined, tz))
    .filter((s) => {
      if (!q) return true
      const st = studentById.get(s.student_uuid)
      return [s.submission_id, st?.name, st?.mobile_number, st?.website_login_number, st?.facebook_id, st?.school_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))

  const pageSize = Math.min(5000, Math.max(1, Number(p.get('page_size')) || 25))
  const page = Math.max(1, Number(p.get('page')) || 1)
  const items: ResponseListItem[] = filtered.slice((page - 1) * pageSize, page * pageSize).map(({ __row: _r, ...submission }) => {
    const st = studentById.get(submission.student_uuid)
    return {
      submission,
      student: st
        ? {
            student_uuid: st.student_uuid,
            name: st.name,
            mobile_number: st.mobile_number,
            website_login_number: st.website_login_number,
            school_name: st.school_name,
          }
        : null,
      course_names: submission.selected_course_ids.map((id) => courseName.get(id) ?? id),
      overall_program_rating: programRating.get(submission.submission_id) ?? null,
    }
  })
  return { total: filtered.length, page, page_size: pageSize, items }
})

export const config: Config = { path: '/api/admin-responses' }
