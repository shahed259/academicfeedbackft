import type { Config } from '@netlify/functions'
import type { StudentDetail, StudentSummary } from '../../src/types'
import { studentActionSchema } from '../../src/schemas/admin'
import { toAsciiDigits } from '../../src/lib/core/strings'
import { AppError } from '../utils/errors'
import { defineHandler, readJson } from '../utils/http'
import { requireConfig } from '../utils/repositories/configRepository'
import { loadResponses } from '../utils/repositories/responseRepository'
import { TABS } from '../utils/schema'
import { getMasterStore } from '../utils/storage'

const norm = (v: string) => toAsciiDigits(v).toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * GET ?q=&batch_id=   → search students (name, mobile, website login, facebook, school)
 * GET ?uuid=          → full student detail
 * POST { action: 'reset', student_uuid } → allow this student to submit again
 */
export default defineHandler({ methods: ['GET', 'POST'], admin: true }, async ({ req, url }) => {
  const store = await getMasterStore()
  const config = await requireConfig(store)

  if (req.method === 'POST') {
    const input = await readJson(req, studentActionSchema)
    if (!config.settings.form.allowAdminReset) {
      throw new AppError('FORBIDDEN', 'Admin reset is disabled in Settings › Form.')
    }
    const data = await loadResponses(store, config.questions)
    const targets = data.submissions.filter((s) => s.student_uuid === input.student_uuid && s.status === 'submitted')
    await store.commit(targets.map((s) => ({ type: 'update' as const, tab: TABS.submissions, rowIndex: s.__row, patch: { status: 'reset' } })))
    return { ok: true, reset: targets.length }
  }

  const data = await loadResponses(store, config.questions)
  const uuid = url.searchParams.get('uuid')
  if (uuid) {
    const student = data.students.find((s) => s.student_uuid === uuid)
    if (!student) throw new AppError('NOT_FOUND', 'Student not found.')
    const detail: StudentDetail = {
      student,
      submissions: data.submissions.filter((s) => s.student_uuid === uuid).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)),
      course_responses: data.courseResponses.filter((r) => r.student_uuid === uuid),
      teacher_responses: data.teacherResponses.filter((r) => r.student_uuid === uuid),
      comments: data.comments.filter((c) => c.student_uuid === uuid),
      overall: data.overall.filter((o) => o.student_uuid === uuid),
    }
    return detail
  }

  const q = norm(url.searchParams.get('q') ?? '')
  const batchId = url.searchParams.get('batch_id') ?? ''
  const subsByStudent = new Map<string, typeof data.submissions>()
  for (const s of data.submissions) subsByStudent.set(s.student_uuid, [...(subsByStudent.get(s.student_uuid) ?? []), s])

  const results: StudentSummary[] = data.students
    .filter((s) => !batchId || s.batch_id === batchId)
    .filter((s) => {
      if (!q) return true
      const hay = [s.name, s.mobile_number, s.website_login_number, s.facebook_id, s.school_name].map(norm)
      return hay.some((h) => h.includes(q))
    })
    .map((s) => {
      const subs = (subsByStudent.get(s.student_uuid) ?? []).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
      return {
        ...s,
        submissions: subs.length,
        last_status: subs[0]?.status ?? '',
        course_ids: [...new Set(subs.filter((x) => x.status !== 'void').flatMap((x) => x.selected_course_ids))],
      }
    })
    .sort((a, b) => b.latest_submission_at.localeCompare(a.latest_submission_at))

  return { total: results.length, items: results.slice(0, 300) }
})

export const config: Config = { path: '/api/admin-students' }
