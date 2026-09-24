/** Processes a student submission: validate → identify → duplicate check → atomic write. */
import type { Student, SubmissionPayload, SubmissionResult } from '../../src/types'
import { CORE_KEYS, STUDENT_CORE_KEYS } from '../../src/lib/core/constants'
import { normalizeBdMobile, normalizeIdentifier, randomId, sanitizeText, uuid } from '../../src/lib/core/strings'
import { answersToRow, joinList } from './cells'
import { appendSubmissionToCourseSheets } from './courseSheetService'
import { AppError } from './errors'
import { requireConfig } from './repositories/configRepository'
import { loadIdentityData, studentToRow } from './repositories/responseRepository'
import { TABS } from './schema'
import { getMasterStore } from './storage'
import type { Row, TableOp } from './tableStore'
import { validateSubmission } from './validationService'

export async function processSubmission(payload: SubmissionPayload, meta: { userAgent: string }): Promise<SubmissionResult> {
  if (payload.website) {
    // Honeypot filled → silently accept without storing (bots get no signal).
    return { submission_id: payload.submission_id, submitted_at: new Date().toISOString() }
  }

  const store = await getMasterStore()
  const config = await requireConfig(store)
  if (!config.settings.form.feedbackOpen) {
    throw new AppError('FORM_CLOSED', config.settings.form.closedMessage || 'Feedback is closed right now.')
  }

  const valid = validateSubmission(payload, config)
  const { students, submissions } = await loadIdentityData(store, config.questions)

  // Idempotent retries: the same submission id is never written twice.
  const existingSubmission = submissions.find((s) => s.submission_id === payload.submission_id)
  if (existingSubmission) return { submission_id: existingSubmission.submission_id, submitted_at: existingSubmission.submitted_at }

  // Identity — default rule: Batch + Website Login Number (optionally + Mobile).
  const loginId = normalizeIdentifier(String(valid.student[CORE_KEYS.websiteLogin] ?? ''))
  const mobile = normalizeBdMobile(String(valid.student[CORE_KEYS.mobile] ?? '')) ?? String(valid.student[CORE_KEYS.mobile] ?? '')
  const rules = config.settings.form
  const sameIdentity = (s: Student) =>
    s.batch_id === valid.batch_id &&
    normalizeIdentifier(s.website_login_number) === loginId &&
    (!rules.duplicateCompareMobile || s.mobile_number === mobile)
  const existingStudent = students.find(sameIdentity)

  // Duplicate protection
  if (existingStudent && rules.duplicateMode === 'block') {
    const previous = submissions.filter((s) => s.student_uuid === existingStudent.student_uuid && s.status === 'submitted')
    if (rules.duplicateScope === 'submission' && previous.length) {
      throw new AppError(
        'DUPLICATE',
        'এই Website Login Number দিয়ে এই Batch-এর Feedback আগেই জমা হয়েছে। কোনো ভুল হলে Fahad\'s Tutorial-এর সাথে যোগাযোগ করো।',
      )
    }
    const already = new Set(previous.flatMap((s) => s.selected_course_ids))
    const overlap = valid.courses.filter((c) => already.has(c.course.course_id)).map((c) => c.course.course_name)
    if (overlap.length) {
      throw new AppError(
        'DUPLICATE',
        `তুমি আগেই ${overlap.join(', ')} Course-এর Feedback দিয়েছ। একই Course-এর Feedback আবার দেওয়া যাবে না।`,
        { courses: overlap },
      )
    }
  }

  const now = new Date().toISOString()
  const submissionId = payload.submission_id
  const studentUuid = existingStudent?.student_uuid ?? uuid()
  const student: Student = {
    student_uuid: studentUuid,
    name: String(valid.student[CORE_KEYS.studentName] ?? ''),
    batch_id: valid.batch_id,
    batch_name: valid.batch_name,
    school_name: String(valid.student[CORE_KEYS.school] ?? ''),
    mobile_number: mobile,
    facebook_id: String(valid.student[CORE_KEYS.facebook] ?? ''),
    website_login_number: String(valid.student[CORE_KEYS.websiteLogin] ?? ''),
    first_submission_at: existingStudent?.first_submission_at || now,
    latest_submission_at: now,
  }

  const extraInfo = Object.fromEntries(
    Object.entries(valid.student).filter(([k]) => !(STUDENT_CORE_KEYS as readonly string[]).includes(k)),
  )
  const submissionRow: Row = {
    submission_id: submissionId,
    student_uuid: studentUuid,
    batch_id: valid.batch_id,
    selected_course_ids: joinList(valid.courses.map((c) => c.course.course_id)),
    status: 'submitted',
    submitted_at: now,
    source_form: payload.source_form,
    direct_course_id: valid.direct_course?.course_id ?? '',
    user_agent_optional: sanitizeText(meta.userAgent, 250),
    admin_notes_optional: '',
    ...answersToRow(extraInfo),
  }
  const base = { submission_id: submissionId, student_uuid: studentUuid, batch_id: valid.batch_id }

  const courseRows: Row[] = valid.courses.map((c) => ({
    ...base,
    course_id: c.course.course_id,
    course_name: c.course.course_name,
    ...answersToRow(c.answers),
    submitted_at: now,
  }))
  const teacherRows: Row[] = valid.courses.flatMap((c) =>
    c.teachers.map((t) => ({
      ...base,
      course_id: c.course.course_id,
      course_name: c.course.course_name,
      teacher_id: t.teacher.teacher_id,
      teacher_name: t.teacher.name,
      ...answersToRow(t.answers),
      submitted_at: now,
    })),
  )
  const commentRows: Row[] = valid.courses
    .filter((c) => c.comment)
    .map((c) => ({
      comment_id: randomId('c', 12),
      ...base,
      course_id: c.course.course_id,
      course_name: c.course.course_name,
      comment: c.comment,
      submitted_at: now,
    }))
  const overallRow: Row = { ...base, ...answersToRow(valid.overall), submitted_at: now }

  const ops: TableOp[] = [
    existingStudent
      ? {
          type: 'update',
          tab: TABS.students,
          rowIndex: existingStudent.__row,
          patch: {
            name: student.name,
            batch_name: student.batch_name,
            school_name: student.school_name,
            mobile_number: student.mobile_number,
            facebook_id: student.facebook_id,
            latest_submission_at: now,
          },
        }
      : { type: 'append', tab: TABS.students, rows: [studentToRow(student)] },
    { type: 'append', tab: TABS.submissions, rows: [submissionRow] },
    { type: 'append', tab: TABS.courseResponses, rows: courseRows },
    { type: 'append', tab: TABS.teacherResponses, rows: teacherRows },
    { type: 'append', tab: TABS.comments, rows: commentRows },
    { type: 'append', tab: TABS.overall, rows: [overallRow] },
  ]
  await store.commit(ops.filter((op) => op.type === 'update' || op.rows.length > 0))

  // Mirror into dedicated course spreadsheets (best effort; the master is the source of truth).
  if (rules.liveCourseSheetAppend) {
    await appendSubmissionToCourseSheets(
      valid.courses.map((c) => c.course).filter((c) => c.sheet_id),
      { student, courseRows, teacherRows, commentRows, submittedAt: now, submissionId },
    ).catch((error) => console.error('[course sheet live append]', error))
  }

  return { submission_id: submissionId, submitted_at: now }
}
