/**
 * End-to-end server test on the LOCAL development adapter: seed → submit →
 * duplicate protection → reports. Exercises the same code paths as Google Sheets
 * above the workbook layer.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SubmissionPayload } from '../src/types'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-feedback-'))
const originalCwd = process.cwd()

type Mods = {
  submission: typeof import('../netlify/utils/submissionService')
  reports: typeof import('../netlify/utils/reportService')
  admin: typeof import('../netlify/utils/adminConfigService')
  storage: typeof import('../netlify/utils/storage')
}
let m: Mods

beforeAll(async () => {
  process.chdir(dir)
  process.env.FT_LOCAL_DEV = '1'
  process.env.STORAGE_ADAPTER = 'local'
  m = {
    submission: await import('../netlify/utils/submissionService'),
    reports: await import('../netlify/utils/reportService'),
    admin: await import('../netlify/utils/adminConfigService'),
    storage: await import('../netlify/utils/storage'),
  }
})

afterAll(() => {
  process.chdir(originalCwd)
  fs.rmSync(dir, { recursive: true, force: true })
})

const teacherAnswers = (r: number) => ({ explanation: r, engagement: r, guidance: r, overall_teacher_rating: r, ...(r <= 3 ? { teacher_improvement_reasons: ['Explanation'] } : {}) })
const courseAnswers = (r: number) => ({
  clarity: r,
  content_quality: r,
  materials: r,
  exam_support: r,
  overall_course_rating: r,
  course_pace: 'ঠিক ছিল',
  ...(r <= 3 ? { course_improvement_reasons: ['Notes / Materials'] } : {}),
})

function payload(login: string, rating: number, courses: Array<[string, string[]]>): SubmissionPayload {
  return {
    submission_id: randomUUID(),
    source_form: 'master',
    student: {
      student_name: 'Test Student',
      batch_id: 'ssc-2027',
      school_name: 'Test School',
      mobile_number: '01712345678',
      facebook_id: 'test.student',
      website_login_number: login,
    },
    courses: courses.map(([course_id, teachers]) => ({
      course_id,
      answers: { ...courseAnswers(rating), course_comment: `comment ${course_id}` },
      teachers: teachers.map((teacher_id) => ({ teacher_id, answers: teacherAnswers(rating) })),
    })),
    overall: { overall_program_rating: rating, best_aspects: ['Exam System'], improvement_areas: ['Notes'] },
  }
}

describe('submission → reports (local adapter)', () => {
  it('stores course and teacher ratings in separate tables and blocks duplicates', async () => {
    await m.submission.processSubmission(payload('01811111111', 5, [['physics', ['fahad']], ['chemistry', ['fahad', 'shawon']]]), { userAgent: 'test' })
    await m.submission.processSubmission(payload('01822222222', 3, [['chemistry', ['fahad', 'shawon']]]), { userAgent: 'test' })
    await expect(
      m.submission.processSubmission(payload('01811111111', 4, [['physics', ['fahad']]]), { userAgent: 'test' }),
    ).rejects.toMatchObject({ code: 'DUPLICATE' })
    // Another course by the same student is allowed (default scope = course).
    await m.submission.processSubmission(payload('01811111111', 4, [['biology', ['fahad', 'shawon']]]), { userAgent: 'test' })

    const input = await m.reports.loadReportInput()
    expect(input.data.students).toHaveLength(2)
    expect(input.data.submissions).toHaveLength(3)
    expect(input.data.courseResponses).toHaveLength(4)
    expect(input.data.teacherResponses).toHaveLength(1 + 2 + 2 + 2)
    expect(input.data.comments).toHaveLength(4)
  })

  it('rejects teachers missing from the assignment', async () => {
    await expect(
      m.submission.processSubmission(payload('01833333333', 5, [['chemistry', ['fahad']]]), { userAgent: 'test' }),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  })

  it('builds teacher reports per course without mixing in course ratings', async () => {
    const input = await m.reports.loadReportInput()
    const report = m.reports.buildTeacherReport(input, { teacher_id: 'fahad' })
    expect(report.total_responses).toBe(4)
    const chem = report.course_breakdown.find((c) => c.id === 'chemistry')!
    expect(chem.responses).toBe(2)
    expect(chem.overall).toBe(4) // (5 + 3) / 2
    const physics = report.course_breakdown.find((c) => c.id === 'physics')!
    expect(physics.overall).toBe(5)
  })

  it('course report counts only the latest response per student after a reset', async () => {
    const input = await m.reports.loadReportInput()
    const student = input.data.students.find((s) => s.website_login_number === '01811111111')!
    const store = await m.storage.getMasterStore()
    const { TABS } = await import('../netlify/utils/schema')
    await store.commit(
      input.data.submissions
        .filter((s) => s.student_uuid === student.student_uuid)
        .map((s) => ({ type: 'update' as const, tab: TABS.submissions, rowIndex: s.__row, patch: { status: 'reset' } })),
    )
    await m.submission.processSubmission(payload('01811111111', 2, [['physics', ['fahad']]]), { userAgent: 'test' })
    const after = await m.reports.loadReportInput()
    const report = m.reports.buildCourseReport(after, { course_id: 'physics' })
    expect(report.total_responses).toBe(1)
    expect(report.overall?.average).toBe(2)
    expect(report.distributions.find((d) => d.key === 'course_improvement_reasons')?.total).toBe(1)
  })

  it('admin can create a course with teachers and it appears in the config', async () => {
    const store = await m.storage.getMasterStore()
    const course = await m.admin.createCourse(store, {
      course_name: 'General Science',
      short_name: 'GS',
      custom_form_slug: '',
      active: true,
      form_enabled: true,
      allow_other_courses: false,
      batches: ['ssc-2027'],
      teachers_by_batch: { 'ssc-2027': ['fahad'] },
    })
    expect(course.custom_form_slug).toBe('general-science')
    await expect(
      m.admin.createCourse(store, { ...course, teachers_by_batch: {}, custom_form_slug: '' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})
