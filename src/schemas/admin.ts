/** Admin input schemas — shared by admin forms (React Hook Form) and Netlify Functions. */
import { z } from 'zod'
import { KEY_PATTERN, RESERVED_KEYS, SLUG_PATTERN } from '../lib/core/constants'
import { DAY_PATTERN } from '../lib/core/dates'

const name = (max = 120) => z.string().trim().min(1, 'Required').max(max)
const id = z.string().trim().min(1).max(80)
const photoUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('/') || /^https:\/\//i.test(v), 'Use an https:// URL or upload a photo')

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(80),
  password: z.string().min(1, 'Password is required').max(200),
})

export const courseInputSchema = z.object({
  course_name: name(),
  short_name: z.string().trim().max(40).default(''),
  custom_form_slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(48)
    .refine((v) => v === '' || SLUG_PATTERN.test(v), 'Use lowercase letters, numbers and dashes')
    .default(''),
  active: z.boolean().default(true),
  form_enabled: z.boolean().default(true),
  allow_other_courses: z.boolean().default(false),
  batches: z.array(id).default([]),
  /** batch_id → teacher ids */
  teachers_by_batch: z.record(id, z.array(id)).default({}),
})
export type CourseInput = z.infer<typeof courseInputSchema>

export const courseActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), data: courseInputSchema, create_sheet: z.boolean().optional() }),
  z.object({ action: z.literal('update'), course_id: id, data: courseInputSchema }),
  z.object({ action: z.literal('patch'), course_id: id, data: courseInputSchema.pick({ active: true, form_enabled: true, allow_other_courses: true }).partial() }),
  z.object({ action: z.literal('duplicate'), course_id: id }),
  z.object({ action: z.literal('delete'), course_id: id }),
  z.object({ action: z.literal('reorder'), ids: z.array(id).min(1) }),
])

export const teacherInputSchema = z.object({
  name: name(),
  photo_url: photoUrl.default(''),
  active: z.boolean().default(true),
  /** course_id → batch ids */
  assignments: z.record(id, z.array(id)).default({}),
})
export type TeacherInput = z.infer<typeof teacherInputSchema>

export const teacherActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), data: teacherInputSchema }),
  z.object({ action: z.literal('update'), teacher_id: id, data: teacherInputSchema }),
  z.object({ action: z.literal('patch'), teacher_id: id, data: z.object({ active: z.boolean().optional(), photo_url: photoUrl.optional() }) }),
  z.object({ action: z.literal('delete'), teacher_id: id }),
  z.object({ action: z.literal('reorder'), ids: z.array(id).min(1) }),
])

export const batchInputSchema = z.object({
  batch_name: name(60),
  active: z.boolean().default(true),
})

export const batchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), data: batchInputSchema, copy_from: id.optional() }),
  z.object({ action: z.literal('update'), batch_id: id, data: batchInputSchema }),
  z.object({ action: z.literal('copy_setup'), source_batch_id: id, target_batch_id: id }),
  z.object({ action: z.literal('delete'), batch_id: id }),
  z.object({ action: z.literal('reorder'), ids: z.array(id).min(1) }),
])

export const conditionSchema = z.object({
  key: z.string().trim().min(1),
  operator: z.enum(['lte', 'lt', 'gte', 'gt', 'eq', 'neq', 'includes', 'answered']),
  value: z.union([z.string().max(200), z.number()]).optional(),
})

export const questionInputSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(KEY_PATTERN, 'Use lowercase letters, numbers and _ (start with a letter)')
      .refine((k) => !RESERVED_KEYS.has(k), 'This key is reserved'),
    label: name(500),
    help_text: z.string().trim().max(500).default(''),
    placeholder: z.string().trim().max(200).default(''),
    type: z.enum(['rating', 'single_select', 'multi_select', 'text', 'textarea']),
    scope: z.enum(['student_info', 'course', 'teacher', 'overall']),
    required: z.boolean().default(true),
    options: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
    condition: conditionSchema.nullable().default(null),
    validation: z.enum(['none', 'bd_mobile', 'phone_or_text', 'facebook', 'email']).default('none'),
    active: z.boolean().default(true),
  })
  .superRefine((q, ctx) => {
    if ((q.type === 'single_select' || q.type === 'multi_select') && q.key !== 'batch_id') {
      if (q.options.length < 2) ctx.addIssue({ code: 'custom', path: ['options'], message: 'Add at least two options' })
      if (new Set(q.options).size !== q.options.length)
        ctx.addIssue({ code: 'custom', path: ['options'], message: 'Options must be unique' })
    }
    if (q.condition && q.condition.key === q.key)
      ctx.addIssue({ code: 'custom', path: ['condition'], message: 'A question cannot depend on itself' })
  })
export type QuestionInput = z.infer<typeof questionInputSchema>

export const questionActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), data: questionInputSchema }),
  z.object({ action: z.literal('update'), question_id: id, data: questionInputSchema }),
  z.object({ action: z.literal('patch'), question_id: id, data: z.object({ active: z.boolean().optional(), required: z.boolean().optional() }) }),
  z.object({ action: z.literal('delete'), question_id: id }),
  z.object({ action: z.literal('reorder'), scope: z.enum(['student_info', 'course', 'teacher', 'overall']), ids: z.array(id).min(1) }),
  z.object({ action: z.literal('restore_defaults'), scope: z.enum(['student_info', 'course', 'teacher', 'overall']) }),
])

export const settingsSchema = z.object({
  general: z.object({
    siteTitle: name(120),
    formTitle: name(160),
    logoUrl: photoUrl,
    introText: z.string().trim().max(2000),
    thankYouText: z.string().trim().max(2000),
    estimatedTime: z.string().trim().max(60),
    privacyNote: z.string().trim().max(1000),
  }),
  form: z.object({
    feedbackOpen: z.boolean(),
    closedMessage: z.string().trim().max(1000),
    duplicateMode: z.enum(['block', 'allow']),
    duplicateScope: z.enum(['course', 'submission']),
    duplicateCompareMobile: z.boolean(),
    allowAdminReset: z.boolean(),
    autosaveEnabled: z.boolean(),
    showReviewPage: z.boolean(),
    directFormsEnabled: z.boolean(),
    liveCourseSheetAppend: z.boolean(),
    timezone: z.string().trim().min(1).max(60),
  }),
  google: z.object({
    driveFolderId: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v === '' || /^[A-Za-z0-9_-]{10,}$/.test(v), 'Paste the folder ID from the Drive URL'),
  }),
  reports: z.object({
    defaultPdfTitle: name(160),
    institutionName: name(160),
    includeLogo: z.boolean(),
    includeComments: z.boolean(),
    includeCharts: z.boolean(),
  }),
})

const day = z.string().regex(DAY_PATTERN).optional()
const rating = z.coerce.number().int().min(1).max(5).optional()

export const reportFilterSchema = z.object({
  batch_id: z.string().max(80).optional(),
  course_id: z.string().max(80).optional(),
  teacher_id: z.string().max(80).optional(),
  from: day,
  to: day,
  min_rating: rating,
  max_rating: rating,
  course_pace: z.string().max(200).optional(),
  improvement_reason: z.string().max(200).optional(),
})

/** Parses URLSearchParams into a ReportFilter, dropping empty values. */
export function parseReportFilter(params: URLSearchParams) {
  const raw: Record<string, string> = {}
  for (const [k, v] of params) if (v !== '' && v !== 'all') raw[k] = v
  return reportFilterSchema.parse(raw)
}

export const sheetMasterActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create-master'), title: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal('connect-master'), spreadsheet: z.string().trim().min(10).max(300) }),
  z.object({ action: z.literal('disconnect-master') }),
  z.object({ action: z.literal('initialize') }),
  z.object({ action: z.literal('test') }),
])

export const studentActionSchema = z.object({
  action: z.literal('reset'),
  student_uuid: z.string().min(1).max(80),
})

export const responseActionSchema = z.object({
  action: z.enum(['void', 'restore', 'note']),
  submission_id: z.string().min(1).max(80),
  note: z.string().max(1000).optional(),
})
