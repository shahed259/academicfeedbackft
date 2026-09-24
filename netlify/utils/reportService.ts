/**
 * Report & analytics computations. Only simple arithmetic means and counts.
 * Course-level and teacher-level ratings are always computed from separate
 * tables and are never mixed.
 *
 * Counting rule: when a student has more than one (non-void) response for the
 * same course, only their LATEST response for that course is counted.
 */
import type {
  AdminSummary,
  Answers,
  BatchReport,
  CourseComment,
  CourseReport,
  CourseResponse,
  CustomReport,
  ExportTable,
  FormQuestion,
  GroupBreakdown,
  OptionDistribution,
  OverallFeedback,
  QuestionScope,
  RatingMetric,
  ReportComment,
  ReportFilter,
  Submission,
  TeacherReport,
  TeacherResponse,
  TrendPoint,
} from '../../src/types'
import { CORE_KEYS } from '../../src/lib/core/constants'
import { addDays, dayRange, formatDateTime, inDayRange, localDay } from '../../src/lib/core/dates'
import { mean, percent, ratingDistribution, round } from '../../src/lib/core/stats'
import { AppError } from './errors'
import { requireConfig, type ConfigSnapshot } from './repositories/configRepository'
import { loadResponses, type ResponseData } from './repositories/responseRepository'
import { getMasterStore } from './storage'

export interface ReportInput {
  config: ConfigSnapshot
  data: ResponseData
}

export async function loadReportInput(): Promise<ReportInput> {
  const store = await getMasterStore()
  const config = await requireConfig(store)
  const data = await loadResponses(store, config.questions)
  return { config, data }
}

// ---------------------------------------------------------------------------
// Effective (counted) data
// ---------------------------------------------------------------------------

export interface EffectiveData {
  submissions: Submission[]
  courseRows: CourseResponse[]
  teacherRows: TeacherResponse[]
  comments: CourseComment[]
  overall: OverallFeedback[]
}

const pairKey = (submissionId: string, courseId: string) => `${submissionId}|${courseId}`

export function effectiveData(data: ResponseData): EffectiveData {
  const valid = new Map(data.submissions.filter((s) => s.status !== 'void').map((s) => [s.submission_id, s]))
  const latestCourse = new Map<string, CourseResponse>()
  for (const r of data.courseResponses) {
    if (!valid.has(r.submission_id)) continue
    const k = `${r.student_uuid}|${r.course_id}`
    const prev = latestCourse.get(k)
    if (!prev || r.submitted_at > prev.submitted_at) latestCourse.set(k, r)
  }
  const kept = new Set([...latestCourse.values()].map((r) => pairKey(r.submission_id, r.course_id)))
  const latestOverall = new Map<string, OverallFeedback>()
  for (const o of data.overall) {
    if (!valid.has(o.submission_id)) continue
    const prev = latestOverall.get(o.student_uuid)
    if (!prev || o.submitted_at > prev.submitted_at) latestOverall.set(o.student_uuid, o)
  }
  return {
    submissions: [...valid.values()],
    courseRows: [...latestCourse.values()],
    teacherRows: data.teacherResponses.filter((r) => kept.has(pairKey(r.submission_id, r.course_id))),
    comments: data.comments.filter((c) => kept.has(pairKey(c.submission_id, c.course_id))),
    overall: [...latestOverall.values()],
  }
}

type Dated = { batch_id: string; submitted_at: string }

function byFilter<T extends Dated>(rows: T[], f: ReportFilter, tz: string, opts: { ignoreBatch?: boolean } = {}): T[] {
  return rows.filter(
    (r) => (opts.ignoreBatch || !f.batch_id || r.batch_id === f.batch_id) && inDayRange(r.submitted_at, f.from, f.to, tz),
  )
}

// ---------------------------------------------------------------------------
// Metric helpers
// ---------------------------------------------------------------------------

function scopeQuestions(config: ConfigSnapshot, scope: QuestionScope): FormQuestion[] {
  return config.questions.filter((q) => q.scope === scope).sort((a, b) => a.order - b.order)
}

function hasAnswers(q: FormQuestion, rows: Array<{ answers: Answers }>) {
  return rows.some((r) => r.answers[q.key] !== undefined)
}

export function ratingMetrics(questions: FormQuestion[], rows: Array<{ answers: Answers }>, prefix = ''): RatingMetric[] {
  return questions
    .filter((q) => q.type === 'rating' && (q.active || hasAnswers(q, rows)))
    .map((q) => {
      const values = rows.map((r) => r.answers[q.key]).filter((v): v is number => typeof v === 'number')
      return {
        key: q.key,
        label: prefix + q.label,
        average: round(mean(values)),
        count: values.length,
        distribution: ratingDistribution(values),
      }
    })
}

export function optionDistributions(questions: FormQuestion[], rows: Array<{ answers: Answers }>, prefix = ''): OptionDistribution[] {
  return questions
    .filter((q) => (q.type === 'single_select' || q.type === 'multi_select') && (q.active || hasAnswers(q, rows)))
    .map((q) => {
      const counts = new Map<string, number>(q.options.map((o) => [o, 0]))
      let total = 0
      for (const r of rows) {
        const v = r.answers[q.key]
        if (v === undefined) continue
        total++
        for (const option of Array.isArray(v) ? v : [String(v)]) counts.set(option, (counts.get(option) ?? 0) + 1)
      }
      return {
        key: q.key,
        label: prefix + q.label,
        type: q.type as OptionDistribution['type'],
        total,
        options: [...counts].map(([option, count]) => ({ option, count, percent: percent(count, total) })),
      }
    })
}

function trend(rows: Array<Dated & { answers?: Answers }>, key: string | null, tz: string, f: ReportFilter): TrendPoint[] {
  if (!rows.length) return []
  const days = rows.map((r) => localDay(r.submitted_at, tz)).filter(Boolean).sort()
  const from = f.from ?? days[0]
  const to = f.to ?? days[days.length - 1]
  const allDays = dayRange(from, to)
  const weekly = allDays.length > 62
  const bucketOf = (day: string) => {
    if (!weekly) return day
    const idx = Math.floor(allDays.indexOf(day) / 7)
    return allDays[idx * 7] ?? day
  }
  const buckets = new Map<string, { n: number; values: number[] }>()
  for (const d of weekly ? allDays.filter((_, i) => i % 7 === 0) : allDays) buckets.set(d, { n: 0, values: [] })
  for (const r of rows) {
    const day = localDay(r.submitted_at, tz)
    const b = buckets.get(bucketOf(day))
    if (!b) continue
    b.n++
    const v = key ? r.answers?.[key] : undefined
    if (typeof v === 'number') b.values.push(v)
  }
  return [...buckets].map(([date, b]) => ({ date, responses: b.n, average: round(mean(b.values)) }))
}

function breakdown<T extends { answers: Answers }>(
  rows: T[],
  groupOf: (r: T) => string,
  groups: Array<{ id: string; name: string }>,
  ratingQs: FormQuestion[],
  overallKey: string,
  opts: { keepEmpty?: boolean } = {},
): GroupBreakdown[] {
  const grouped = new Map<string, T[]>()
  for (const r of rows) {
    const g = groupOf(r)
    grouped.set(g, [...(grouped.get(g) ?? []), r])
  }
  const known = new Set(groups.map((g) => g.id))
  const extra = [...grouped.keys()].filter((id) => !known.has(id)).map((id) => ({ id, name: id }))
  return [...groups, ...extra]
    .map((g) => {
      const list = grouped.get(g.id) ?? []
      const metrics: Record<string, number | null> = {}
      for (const q of ratingQs) metrics[q.key] = round(mean(list.map((r) => r.answers[q.key] as number | undefined)))
      return { id: g.id, name: g.name, responses: list.length, overall: metrics[overallKey] ?? null, metrics }
    })
    .filter((g) => opts.keepEmpty || g.responses > 0)
}

const columnsOf = (qs: FormQuestion[]) => qs.map((q) => ({ key: q.key, label: q.label }))

function batchName(config: ConfigSnapshot, id: string | undefined): string {
  if (!id) return 'All batches'
  return config.batches.find((b) => b.batch_id === id)?.batch_name ?? id
}

function toReportComment(config: ConfigSnapshot, c: CourseComment): ReportComment {
  return {
    course_id: c.course_id,
    course_name: c.course_name,
    batch_name: batchName(config, c.batch_id),
    comment: c.comment,
    submitted_at: c.submitted_at,
  }
}

function cellValue(v: Answers[string]): string | number {
  if (v === undefined) return ''
  if (Array.isArray(v)) return v.join('; ')
  return v
}

function responseTable(
  name: string,
  config: ConfigSnapshot,
  questions: FormQuestion[],
  rows: Array<Dated & { submission_id: string; answers: Answers; course_name?: string; teacher_name?: string }>,
  extraCols: Array<{ label: string; get: (r: (typeof rows)[number]) => string }>,
): ExportTable {
  const qs = questions.filter((q) => q.type !== 'textarea' || hasAnswers(q, rows))
  const tz = config.settings.form.timezone
  return {
    name,
    columns: ['Response ID', 'Batch', 'Submitted', ...extraCols.map((c) => c.label), ...qs.map((q) => q.label)],
    rows: [...rows]
      .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
      .map((r) => [
        r.submission_id.slice(0, 8),
        batchName(config, r.batch_id),
        formatDateTime(r.submitted_at, tz),
        ...extraCols.map((c) => c.get(r)),
        ...qs.map((q) => cellValue(r.answers[q.key])),
      ]),
  }
}

function summaryTable(metrics: RatingMetric[], extra: Array<[string, string | number]>): ExportTable {
  return {
    name: 'Summary',
    columns: ['Metric', 'Value', 'Responses'],
    rows: [
      ...extra.map(([k, v]) => [k, v, ''] as Array<string | number>),
      ...metrics.map((m) => [m.label, m.average ?? '—', m.count]),
    ],
  }
}

function distributionTable(dists: OptionDistribution[]): ExportTable {
  return {
    name: 'Distributions',
    columns: ['Question', 'Option', 'Count', 'Percent'],
    rows: dists.flatMap((d) => d.options.map((o) => [d.label, o.option, o.count, `${o.percent}%`])),
  }
}

function breakdownTable(name: string, groups: GroupBreakdown[], ratingQs: FormQuestion[]): ExportTable {
  return {
    name,
    columns: ['Name', 'Responses', ...ratingQs.map((q) => q.label)],
    rows: groups.map((g) => [g.name, g.responses, ...ratingQs.map((q) => g.metrics[q.key] ?? '—')]),
  }
}

function commentsTable(config: ConfigSnapshot, comments: ReportComment[]): ExportTable {
  return {
    name: 'Comments',
    columns: ['Course', 'Batch', 'Submitted', 'Comment'],
    rows: comments.map((c) => [c.course_name, c.batch_name, formatDateTime(c.submitted_at, config.settings.form.timezone), c.comment]),
  }
}

function dateLabel(f: ReportFilter): string {
  if (f.from && f.to) return `${f.from} → ${f.to}`
  if (f.from) return `From ${f.from}`
  if (f.to) return `Until ${f.to}`
  return 'All time'
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export function buildCourseReport({ config, data }: ReportInput, filter: ReportFilter): CourseReport {
  const course = config.courses.find((c) => c.course_id === filter.course_id)
  if (!course) throw new AppError('NOT_FOUND', 'Select a course.')
  const tz = config.settings.form.timezone
  const eff = effectiveData(data)
  const forCourse = <T extends { course_id: string }>(rows: T[]) => rows.filter((r) => r.course_id === course.course_id)
  const courseRows = byFilter(forCourse(eff.courseRows), filter, tz)
  const teacherRows = byFilter(forCourse(eff.teacherRows), filter, tz)
  const comments = byFilter(forCourse(eff.comments), filter, tz)

  const courseQs = scopeQuestions(config, 'course').filter((q) => q.key !== CORE_KEYS.courseComment)
  const teacherRatingQs = scopeQuestions(config, 'teacher').filter((q) => q.type === 'rating')
  const courseRatingQs = courseQs.filter((q) => q.type === 'rating')
  const metrics = ratingMetrics(courseQs, courseRows)
  const distributions = optionDistributions(courseQs, courseRows)

  const assigned = new Set(config.assignments.filter((a) => a.course_id === course.course_id).map((a) => a.teacher_id))
  const teacherGroups = config.teachers
    .filter((t) => assigned.has(t.teacher_id))
    .map((t) => ({ id: t.teacher_id, name: t.name }))
  const teachers = breakdown(teacherRows, (r) => r.teacher_id, teacherGroups, teacherRatingQs, CORE_KEYS.teacherOverall, { keepEmpty: true })
  const batchRows = byFilter(forCourse(eff.courseRows), filter, tz, { ignoreBatch: true })
  const batchComparison = breakdown(
    batchRows,
    (r) => r.batch_id,
    config.batches.filter((b) => course.batches.includes(b.batch_id)).map((b) => ({ id: b.batch_id, name: b.batch_name })),
    courseRatingQs,
    CORE_KEYS.courseOverall,
  )
  const reportComments = comments
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .map((c) => toReportComment(config, c))

  return {
    kind: 'course',
    title: `Course Report — ${course.course_name}`,
    course: { course_id: course.course_id, course_name: course.course_name, short_name: course.short_name },
    batch_name: batchName(config, filter.batch_id),
    filters: { ...filter },
    generated_at: new Date().toISOString(),
    total_responses: courseRows.length,
    overall: metrics.find((m) => m.key === CORE_KEYS.courseOverall) ?? null,
    metrics,
    distributions,
    teachers,
    teacher_columns: columnsOf(teacherRatingQs),
    batch_comparison: batchComparison,
    trend: trend(courseRows, CORE_KEYS.courseOverall, tz, filter),
    comments: reportComments,
    tables: [
      summaryTable(metrics, [
        ['Course', course.course_name],
        ['Batch', batchName(config, filter.batch_id)],
        ['Date range', dateLabel(filter)],
        ['Total responses', courseRows.length],
      ]),
      distributionTable(distributions),
      breakdownTable('Teachers', teachers, teacherRatingQs),
      responseTable('Course Responses', config, courseQs, courseRows, []),
      responseTable('Teacher Responses', config, scopeQuestions(config, 'teacher'), teacherRows, [
        { label: 'Teacher', get: (r) => r.teacher_name ?? '' },
      ]),
      commentsTable(config, reportComments),
    ],
  }
}

export function buildTeacherReport({ config, data }: ReportInput, filter: ReportFilter): TeacherReport {
  const teacher = config.teachers.find((t) => t.teacher_id === filter.teacher_id)
  if (!teacher) throw new AppError('NOT_FOUND', 'Select a teacher.')
  const tz = config.settings.form.timezone
  const eff = effectiveData(data)
  const mine = eff.teacherRows.filter(
    (r) => r.teacher_id === teacher.teacher_id && (!filter.course_id || r.course_id === filter.course_id),
  )
  const rows = byFilter(mine, filter, tz)
  const teacherQs = scopeQuestions(config, 'teacher')
  const ratingQs = teacherQs.filter((q) => q.type === 'rating')
  const metrics = ratingMetrics(teacherQs, rows)
  const distributions = optionDistributions(teacherQs, rows)

  const taught = new Set(config.assignments.filter((a) => a.teacher_id === teacher.teacher_id).map((a) => a.course_id))
  const courseGroups = config.courses
    .filter((c) => taught.has(c.course_id) && (!filter.course_id || c.course_id === filter.course_id))
    .map((c) => ({ id: c.course_id, name: c.course_name }))
  const courseBreakdown = breakdown(rows, (r) => r.course_id, courseGroups, ratingQs, CORE_KEYS.teacherOverall, { keepEmpty: true })
  const batchBreakdown = breakdown(
    byFilter(mine, filter, tz, { ignoreBatch: true }),
    (r) => r.batch_id,
    config.batches.map((b) => ({ id: b.batch_id, name: b.batch_name })),
    ratingQs,
    CORE_KEYS.teacherOverall,
  )
  const pairs = new Set(rows.map((r) => pairKey(r.submission_id, r.course_id)))
  const comments = eff.comments
    .filter((c) => pairs.has(pairKey(c.submission_id, c.course_id)))
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .map((c) => toReportComment(config, c))
  const courseName = filter.course_id ? (config.courses.find((c) => c.course_id === filter.course_id)?.course_name ?? '') : 'All courses'

  return {
    kind: 'teacher',
    title: `Teacher Report — ${teacher.name}`,
    teacher: { teacher_id: teacher.teacher_id, name: teacher.name, photo_url: teacher.photo_url },
    course_name: courseName,
    batch_name: batchName(config, filter.batch_id),
    filters: { ...filter },
    generated_at: new Date().toISOString(),
    total_responses: rows.length,
    overall: metrics.find((m) => m.key === CORE_KEYS.teacherOverall) ?? null,
    metrics,
    distributions,
    course_breakdown: courseBreakdown,
    batch_breakdown: batchBreakdown,
    trend: trend(rows, CORE_KEYS.teacherOverall, tz, filter),
    comments,
    tables: [
      summaryTable(metrics, [
        ['Teacher', teacher.name],
        ['Course', courseName],
        ['Batch', batchName(config, filter.batch_id)],
        ['Date range', dateLabel(filter)],
        ['Total responses', rows.length],
      ]),
      breakdownTable('Course Breakdown', courseBreakdown, ratingQs),
      breakdownTable('Batch Breakdown', batchBreakdown, ratingQs),
      distributionTable(distributions),
      responseTable('Teacher Responses', config, teacherQs, rows, [{ label: 'Course', get: (r) => r.course_name ?? '' }]),
      commentsTable(config, comments),
    ],
  }
}

export function buildBatchReport({ config, data }: ReportInput, filter: ReportFilter): BatchReport {
  const tz = config.settings.form.timezone
  const eff = effectiveData(data)
  const submissions = byFilter(eff.submissions, filter, tz)
  const courseRows = byFilter(eff.courseRows, filter, tz)
  const teacherRows = byFilter(eff.teacherRows, filter, tz)
  const overall = byFilter(eff.overall, filter, tz)
  const overallQs = scopeQuestions(config, 'overall')
  const courseRatingQs = scopeQuestions(config, 'course').filter((q) => q.type === 'rating')
  const teacherRatingQs = scopeQuestions(config, 'teacher').filter((q) => q.type === 'rating')
  const programMetrics = ratingMetrics(overallQs, overall)
  const program = programMetrics.find((m) => m.key === CORE_KEYS.programOverall) ?? programMetrics[0] ?? null
  const programDistributions = optionDistributions(overallQs, overall)

  const courses = breakdown(
    courseRows,
    (r) => r.course_id,
    config.courses.filter((c) => !filter.batch_id || c.batches.includes(filter.batch_id)).map((c) => ({ id: c.course_id, name: c.course_name })),
    courseRatingQs,
    CORE_KEYS.courseOverall,
  )
  const teachers = breakdown(
    teacherRows,
    (r) => r.teacher_id,
    config.teachers.map((t) => ({ id: t.teacher_id, name: t.name })),
    teacherRatingQs,
    CORE_KEYS.teacherOverall,
  )
  const textKeys = overallQs.filter((q) => q.type === 'textarea' || q.type === 'text').map((q) => q.key)
  const suggestions: ReportComment[] = overall
    .flatMap((o) =>
      textKeys
        .map((k) => o.answers[k])
        .filter((v): v is string => typeof v === 'string' && v.length > 0)
        .map((comment) => ({
          course_id: '',
          course_name: 'Overall',
          batch_name: batchName(config, o.batch_id),
          comment,
          submitted_at: o.submitted_at,
        })),
    )
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
  const courseAverage = round(mean(courseRows.map((r) => r.answers[CORE_KEYS.courseOverall] as number | undefined)))
  const teacherAverage = round(mean(teacherRows.map((r) => r.answers[CORE_KEYS.teacherOverall] as number | undefined)))

  return {
    kind: 'batch',
    title: `Batch Report — ${batchName(config, filter.batch_id)}`,
    batch_name: batchName(config, filter.batch_id),
    filters: { ...filter },
    generated_at: new Date().toISOString(),
    total_submissions: submissions.length,
    total_students: new Set(submissions.map((s) => s.student_uuid)).size,
    course_average: courseAverage,
    teacher_average: teacherAverage,
    program,
    program_distributions: programDistributions,
    courses,
    course_columns: columnsOf(courseRatingQs),
    teachers,
    teacher_columns: columnsOf(teacherRatingQs),
    trend: trend(overall, CORE_KEYS.programOverall, tz, filter),
    suggestions,
    tables: [
      summaryTable(programMetrics, [
        ['Batch', batchName(config, filter.batch_id)],
        ['Date range', dateLabel(filter)],
        ['Submissions', submissions.length],
        ['Students', new Set(submissions.map((s) => s.student_uuid)).size],
        ['Average course rating', courseAverage ?? '—'],
        ['Average teacher rating', teacherAverage ?? '—'],
      ]),
      breakdownTable('Courses', courses, courseRatingQs),
      breakdownTable('Teachers', teachers, teacherRatingQs),
      distributionTable(programDistributions),
      responseTable('Overall Feedback', config, overallQs, overall, []),
    ],
  }
}

export function buildCustomReport({ config, data }: ReportInput, filter: ReportFilter): CustomReport {
  const tz = config.settings.form.timezone
  const eff = effectiveData(data)
  const inRange = (v: unknown) =>
    typeof v === 'number' && (!filter.min_rating || v >= filter.min_rating) && (!filter.max_rating || v <= filter.max_rating)
  const includes = (v: unknown, needle: string) => (Array.isArray(v) ? v.includes(needle) : String(v ?? '') === needle)

  let courseRows = byFilter(eff.courseRows, filter, tz).filter((r) => !filter.course_id || r.course_id === filter.course_id)
  let teacherRows = byFilter(eff.teacherRows, filter, tz).filter(
    (r) => (!filter.course_id || r.course_id === filter.course_id) && (!filter.teacher_id || r.teacher_id === filter.teacher_id),
  )
  if (filter.teacher_id) {
    const pairs = new Set(teacherRows.map((r) => pairKey(r.submission_id, r.course_id)))
    courseRows = courseRows.filter((r) => pairs.has(pairKey(r.submission_id, r.course_id)))
  }
  if (filter.course_pace) {
    courseRows = courseRows.filter((r) => r.answers[CORE_KEYS.coursePace] === filter.course_pace)
    const pairs = new Set(courseRows.map((r) => pairKey(r.submission_id, r.course_id)))
    teacherRows = teacherRows.filter((r) => pairs.has(pairKey(r.submission_id, r.course_id)))
  }
  if (filter.min_rating || filter.max_rating) {
    courseRows = courseRows.filter((r) => inRange(r.answers[CORE_KEYS.courseOverall]))
    teacherRows = teacherRows.filter((r) => inRange(r.answers[CORE_KEYS.teacherOverall]))
  }
  if (filter.improvement_reason) {
    const reason = filter.improvement_reason
    courseRows = courseRows.filter((r) => includes(r.answers[CORE_KEYS.courseImprovement], reason))
    teacherRows = teacherRows.filter((r) => includes(r.answers[CORE_KEYS.teacherImprovement], reason))
  }

  const courseQs = scopeQuestions(config, 'course').filter((q) => q.key !== CORE_KEYS.courseComment)
  const teacherQs = scopeQuestions(config, 'teacher')
  const metrics = [...ratingMetrics(courseQs, courseRows, 'Course · '), ...ratingMetrics(teacherQs, teacherRows, 'Teacher · ')]
  const distributions = [
    ...optionDistributions(courseQs, courseRows, 'Course · '),
    ...optionDistributions(teacherQs, teacherRows, 'Teacher · '),
  ]
  const courseOverall = round(mean(courseRows.map((r) => r.answers[CORE_KEYS.courseOverall] as number | undefined)))
  const teacherOverall = round(mean(teacherRows.map((r) => r.answers[CORE_KEYS.teacherOverall] as number | undefined)))

  return {
    kind: 'custom',
    title: 'Custom Report',
    filters: { ...filter },
    generated_at: new Date().toISOString(),
    course_rows: courseRows.length,
    teacher_rows: teacherRows.length,
    course_overall: courseOverall,
    teacher_overall: teacherOverall,
    metrics,
    distributions,
    tables: [
      summaryTable(metrics, [
        ['Date range', dateLabel(filter)],
        ['Course responses', courseRows.length],
        ['Teacher responses', teacherRows.length],
      ]),
      distributionTable(distributions),
      responseTable('Course Responses', config, courseQs, courseRows, [{ label: 'Course', get: (r) => r.course_name ?? '' }]),
      responseTable('Teacher Responses', config, teacherQs, teacherRows, [
        { label: 'Course', get: (r) => r.course_name ?? '' },
        { label: 'Teacher', get: (r) => r.teacher_name ?? '' },
      ]),
    ],
  }
}

export function buildAdminSummary({ config, data }: ReportInput): AdminSummary {
  const tz = config.settings.form.timezone
  const eff = effectiveData(data)
  const today = localDay(new Date(), tz)
  const weekStart = addDays(today, -6)
  const monthStart = addDays(today, -29)
  const subDays = eff.submissions.map((s) => localDay(s.submitted_at, tz))
  const overTime = trend(
    eff.submissions.filter((s) => localDay(s.submitted_at, tz) >= monthStart),
    null,
    tz,
    { from: monthStart, to: today },
  )
  const courseRatingQs = scopeQuestions(config, 'course').filter((q) => q.type === 'rating')
  const teacherRatingQs = scopeQuestions(config, 'teacher').filter((q) => q.type === 'rating')
  const courseOverall = (rows: CourseResponse[]) => round(mean(rows.map((r) => r.answers[CORE_KEYS.courseOverall] as number | undefined)))
  const teacherOverall = (rows: TeacherResponse[]) => round(mean(rows.map((r) => r.answers[CORE_KEYS.teacherOverall] as number | undefined)))

  return {
    generated_at: new Date().toISOString(),
    total_responses: eff.submissions.length,
    batch_counts: config.batches.map((b) => ({
      batch_id: b.batch_id,
      batch_name: b.batch_name,
      responses: eff.submissions.filter((s) => s.batch_id === b.batch_id).length,
    })),
    active_courses: config.courses.filter((c) => c.active).length,
    active_teachers: config.teachers.filter((t) => t.active).length,
    average_course_rating: courseOverall(eff.courseRows),
    average_teacher_rating: teacherOverall(eff.teacherRows),
    responses_today: subDays.filter((d) => d === today).length,
    responses_this_week: subDays.filter((d) => d >= weekStart && d <= today).length,
    responses_over_time: overTime.length ? overTime : dayRange(monthStart, today).map((date) => ({ date, responses: 0, average: null })),
    course_averages: breakdown(
      eff.courseRows,
      (r) => r.course_id,
      config.courses.filter((c) => c.active).map((c) => ({ id: c.course_id, name: c.short_name || c.course_name })),
      courseRatingQs,
      CORE_KEYS.courseOverall,
      { keepEmpty: true },
    ),
    teacher_averages: breakdown(
      eff.teacherRows,
      (r) => r.teacher_id,
      config.teachers.filter((t) => t.active).map((t) => ({ id: t.teacher_id, name: t.name })),
      teacherRatingQs,
      CORE_KEYS.teacherOverall,
      { keepEmpty: true },
    ),
    batch_comparison: config.batches.map((b) => ({
      batch_id: b.batch_id,
      batch_name: b.batch_name,
      responses: eff.submissions.filter((s) => s.batch_id === b.batch_id).length,
      course_average: courseOverall(eff.courseRows.filter((r) => r.batch_id === b.batch_id)),
      teacher_average: teacherOverall(eff.teacherRows.filter((r) => r.batch_id === b.batch_id)),
    })),
  }
}
