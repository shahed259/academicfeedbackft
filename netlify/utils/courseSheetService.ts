/**
 * Dedicated per-course spreadsheets ("SSC Academic Feedback - Physics").
 * The master spreadsheet is always the source of truth: a sync REPLACES the
 * course sheet's tabs from master data, so nothing is ever duplicated.
 */
import type { Course, CourseSheetResult, Student } from '../../src/types'
import { columnLetter, quoteTab } from './google/googleSheetsService'
import { answersToRow } from './cells'
import { driveFolderFromEnv } from './env'
import { AppError, isAppError } from './errors'
import { configWriter, loadConfig, type ConfigSnapshot } from './repositories/configRepository'
import { loadResponses, studentToRow } from './repositories/responseRepository'
import { COURSE_SHEET_HEADERS, COURSE_SHEET_TABS } from './schema'
import { getBackend, getMasterStore, spreadsheetUrl } from './storage'
import { TableStore, type Row } from './tableStore'

const TAB_ORDER = [
  COURSE_SHEET_TABS.summary,
  COURSE_SHEET_TABS.students,
  COURSE_SHEET_TABS.courseResponses,
  COURSE_SHEET_TABS.teacherResponses,
  COURSE_SHEET_TABS.comments,
]

function courseStore(sheetId: string): TableStore {
  return new TableStore(getBackend(), sheetId, COURSE_SHEET_HEADERS as unknown as Record<string, string[]>)
}

export function courseSheetTitle(course: Course): string {
  return `SSC Academic Feedback - ${course.course_name}`
}

/** Open-ended data column of `tab` (e.g. 'Course_Responses'!F2:F), located by header name. */
function colRef(tab: string, headers: string[], key: string): string | null {
  const i = headers.indexOf(key)
  if (i < 0) return null
  const letter = columnLetter(i + 1)
  return `${quoteTab(tab)}!${letter}2:${letter}`
}

/**
 * Summary tab uses live formulas so it stays correct as rows are appended.
 * Columns are only ever appended, so the referenced letters stay stable.
 */
function summaryValues(
  course: Course,
  config: ConfigSnapshot,
  headers: Record<string, string[]>,
): Array<Array<string | number>> {
  const cr = COURSE_SHEET_TABS.courseResponses
  const tr = COURSE_SHEET_TABS.teacherResponses
  const courseRatings = config.questions.filter((q) => q.scope === 'course' && q.type === 'rating' && q.active)
  const teacherRatings = config.questions.filter((q) => q.scope === 'teacher' && q.type === 'rating' && q.active)
  const teacherIds = new Set(config.assignments.filter((a) => a.course_id === course.course_id).map((a) => a.teacher_id))
  const teachers = config.teachers.filter((t) => teacherIds.has(t.teacher_id))
  const idCol = colRef(tr, headers[tr] ?? [], 'teacher_id')

  const avg = (key: string) => {
    const ref = colRef(cr, headers[cr] ?? [], key)
    return ref ? `=IFERROR(ROUND(AVERAGE(${ref}),2),"—")` : '—'
  }
  const avgIf = (key: string, teacherId: string) => {
    const ref = colRef(tr, headers[tr] ?? [], key)
    return ref && idCol ? `=IFERROR(ROUND(AVERAGEIF(${idCol},"${teacherId}",${ref}),2),"—")` : '—'
  }
  const countIf = (teacherId: string) => (idCol ? `=COUNTIF(${idCol},"${teacherId}")` : 0)

  return [
    [`SSC Academic Feedback — ${course.course_name}`, ''],
    ['Course ID', course.course_id],
    ['Last full sync', new Date().toISOString()],
    ['Note', 'Averages update automatically. Data is mirrored from the master spreadsheet.'],
    ['', ''],
    ['Total course responses', `=COUNTA(${quoteTab(cr)}!A2:A)`],
    ...courseRatings.map((q) => [`Average — ${q.label}`, avg(q.key)]),
    ['', ''],
    ['Teacher', 'Responses', ...teacherRatings.map((q) => q.label)],
    ...teachers.map((t) => [t.name, countIf(t.teacher_id), ...teacherRatings.map((q) => avgIf(q.key, t.teacher_id))]),
  ]
}

async function buildCourseRows(course: Course) {
  const master = await getMasterStore()
  const config = await loadConfig(master)
  const data = await loadResponses(master, config.questions)
  const valid = new Set(data.submissions.filter((s) => s.status !== 'void').map((s) => s.submission_id))
  const courseResponses = data.courseResponses.filter((r) => r.course_id === course.course_id && valid.has(r.submission_id))
  const submissionIds = new Set(courseResponses.map((r) => r.submission_id))
  const studentByUuid = new Map(data.students.map((s) => [s.student_uuid, s]))
  const subById = new Map(data.submissions.map((s) => [s.submission_id, s]))

  const students: Row[] = [...submissionIds].map((id) => {
    const sub = subById.get(id)!
    const st = studentByUuid.get(sub.student_uuid)
    return { submission_id: id, ...(st ? studentToRow(st) : { student_uuid: sub.student_uuid }), submitted_at: sub.submitted_at }
  })
  const base = (r: { submission_id: string; student_uuid: string; batch_id: string }) => ({
    submission_id: r.submission_id,
    student_uuid: r.student_uuid,
    batch_id: r.batch_id,
  })
  return {
    config,
    students,
    courseRows: courseResponses.map((r) => ({
      ...base(r),
      course_id: r.course_id,
      course_name: r.course_name,
      ...answersToRow(r.answers),
      submitted_at: r.submitted_at,
    })),
    teacherRows: data.teacherResponses
      .filter((r) => r.course_id === course.course_id && submissionIds.has(r.submission_id))
      .map((r) => ({
        ...base(r),
        course_id: r.course_id,
        course_name: r.course_name,
        teacher_id: r.teacher_id,
        teacher_name: r.teacher_name,
        ...answersToRow(r.answers),
        submitted_at: r.submitted_at,
      })),
    comments: data.comments
      .filter((c) => c.course_id === course.course_id && submissionIds.has(c.submission_id))
      .map((c) => ({ ...c }) as unknown as Row),
  }
}

/** Replaces all tabs of the course sheet with the current master data. */
export async function syncCourseSheet(course: Course): Promise<void> {
  if (!course.sheet_id) throw new AppError('NOT_FOUND', `${course.course_name} has no separate sheet yet.`)
  const store = courseStore(course.sheet_id)
  await store.ensureTabs(TAB_ORDER)
  const { config, students, courseRows, teacherRows, comments } = await buildCourseRows(course)
  await store.replace(COURSE_SHEET_TABS.students, students)
  await store.replace(COURSE_SHEET_TABS.courseResponses, courseRows)
  await store.replace(COURSE_SHEET_TABS.teacherResponses, teacherRows)
  await store.replace(COURSE_SHEET_TABS.comments, comments)
  const headers = await store.backend.readHeaders(course.sheet_id, [
    COURSE_SHEET_TABS.courseResponses,
    COURSE_SHEET_TABS.teacherResponses,
  ])
  const summary = summaryValues(course, config, headers)
  await store.backend.replaceTab(course.sheet_id, COURSE_SHEET_TABS.summary, summary, { formulas: true })
}

async function saveCourseSheetFields(courseId: string, fields: Partial<Course>): Promise<Course> {
  const master = await getMasterStore()
  const config = await loadConfig(master, { fresh: true })
  const course = config.courses.find((c) => c.course_id === courseId)
  if (!course) throw new AppError('NOT_FOUND', 'Course not found.')
  const updated = { ...course, ...fields, updated_at: new Date().toISOString() }
  await configWriter.courses(
    master,
    config.courses.map((c) => (c.course_id === courseId ? updated : c)),
  )
  return updated
}

async function sheetExists(sheetId: string): Promise<boolean> {
  try {
    await getBackend().meta(sheetId, true)
    return true
  } catch (error) {
    if (isAppError(error) && (error.code === 'GOOGLE_PERMISSION' || error.code === 'NOT_FOUND')) return false
    throw error
  }
}

export async function createCourseSheet(courseId: string, opts: { force?: boolean } = {}): Promise<CourseSheetResult> {
  const master = await getMasterStore()
  const config = await loadConfig(master, { fresh: true })
  const course = config.courses.find((c) => c.course_id === courseId)
  if (!course) throw new AppError('NOT_FOUND', 'Course not found.')
  const result = (status: CourseSheetResult['status'], message: string, url = ''): CourseSheetResult => ({
    course_id: course.course_id,
    course_name: course.course_name,
    ok: status !== 'failed',
    status,
    message,
    sheet_url: url,
  })

  try {
    if (course.sheet_id && !opts.force && (await sheetExists(course.sheet_id))) {
      return result('exists', 'A separate sheet already exists — not duplicated.', course.sheet_url || spreadsheetUrl(course.sheet_id))
    }
    const backend = getBackend()
    const folderId = config.settings.google.driveFolderId || driveFolderFromEnv()
    const created = await backend.create(courseSheetTitle(course), TAB_ORDER, folderId, config.settings.form.timezone)
    const saved = await saveCourseSheetFields(course.course_id, {
      sheet_id: created.id,
      sheet_url: created.url,
      sheet_synced_at: '',
    })
    await syncCourseSheet(saved)
    await saveCourseSheetFields(course.course_id, { sheet_synced_at: new Date().toISOString() })
    return result('created', 'Sheet created and filled with existing responses.', created.url)
  } catch (error) {
    if (!isAppError(error)) console.error('[createCourseSheet]', error)
    return result('failed', isAppError(error) ? error.message : 'Could not create the sheet.')
  }
}

export async function syncCourseSheetById(courseId: string): Promise<CourseSheetResult> {
  const master = await getMasterStore()
  const config = await loadConfig(master, { fresh: true })
  const course = config.courses.find((c) => c.course_id === courseId)
  if (!course) throw new AppError('NOT_FOUND', 'Course not found.')
  const base = { course_id: course.course_id, course_name: course.course_name, sheet_url: course.sheet_url }
  if (!course.sheet_id) return { ...base, ok: true, status: 'skipped', message: 'No separate sheet — create one first.' }
  try {
    await syncCourseSheet(course)
    await saveCourseSheetFields(course.course_id, { sheet_synced_at: new Date().toISOString() })
    return { ...base, ok: true, status: 'synced', message: 'Synced from the master spreadsheet.' }
  } catch (error) {
    if (!isAppError(error)) console.error('[syncCourseSheet]', error)
    return { ...base, ok: false, status: 'failed', message: isAppError(error) ? error.message : 'Sync failed.' }
  }
}

/**
 * Runs `task` for each course id until the time budget is used, so a single
 * function call stays within Netlify's execution limit. The client calls
 * again with the returned `pending` ids.
 */
export async function runBudgeted(
  ids: string[],
  task: (id: string) => Promise<CourseSheetResult>,
  budgetMs = 7000,
): Promise<{ results: CourseSheetResult[]; pending: string[] }> {
  const started = Date.now()
  const results: CourseSheetResult[] = []
  const queue = [...ids]
  while (queue.length && (results.length === 0 || Date.now() - started < budgetMs)) {
    results.push(await task(queue.shift()!))
  }
  return { results, pending: queue }
}

/** Live mirror of one submission into each course's dedicated sheet. */
export async function appendSubmissionToCourseSheets(
  courses: Course[],
  payload: {
    student: Student
    courseRows: Row[]
    teacherRows: Row[]
    commentRows: Row[]
    submittedAt: string
    submissionId: string
  },
): Promise<void> {
  await Promise.all(
    courses.map(async (course) => {
      const store = courseStore(course.sheet_id)
      const forCourse = (rows: Row[]) => rows.filter((r) => r.course_id === course.course_id)
      await store.commit([
        {
          type: 'append',
          tab: COURSE_SHEET_TABS.students,
          rows: [{ submission_id: payload.submissionId, ...studentToRow(payload.student), submitted_at: payload.submittedAt }],
        },
        { type: 'append', tab: COURSE_SHEET_TABS.courseResponses, rows: forCourse(payload.courseRows) },
        { type: 'append', tab: COURSE_SHEET_TABS.teacherResponses, rows: forCourse(payload.teacherRows) },
        ...(forCourse(payload.commentRows).length
          ? [{ type: 'append' as const, tab: COURSE_SHEET_TABS.comments, rows: forCourse(payload.commentRows) }]
          : []),
      ])
    }),
  )
}
