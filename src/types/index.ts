/**
 * Core domain types shared by the React app and the Netlify Functions.
 * Keep this file free of runtime imports so it can be used on both sides.
 */

export type ISODateString = string

// ---------------------------------------------------------------------------
// Configurable entities
// ---------------------------------------------------------------------------

export interface Batch {
  batch_id: string
  batch_name: string
  active: boolean
  order: number
  created_at: ISODateString
  updated_at: ISODateString
}

export interface Course {
  course_id: string
  course_name: string
  short_name: string
  active: boolean
  /** Batch IDs this course is offered to. */
  batches: string[]
  /** URL slug for the direct form: /f/<slug> */
  custom_form_slug: string
  /** Direct form open/closed (the master form is controlled in Settings). */
  form_enabled: boolean
  /** On the direct form, allow the student to also pick other courses. */
  allow_other_courses: boolean
  order: number
  /** Dedicated Google Spreadsheet for this course (admin only, never public). */
  sheet_id: string
  sheet_url: string
  sheet_synced_at: string
  created_at: ISODateString
  updated_at: ISODateString
}

/** Course with teacher assignments resolved (admin views). */
export interface CourseWithTeachers extends Course {
  teacher_ids: string[]
}

export interface Teacher {
  teacher_id: string
  name: string
  photo_url: string
  active: boolean
  order: number
  created_at: ISODateString
  updated_at: ISODateString
}

/** Teacher with assignments resolved (admin views). */
export interface TeacherWithAssignments extends Teacher {
  assigned_courses: string[]
  assigned_batches: string[]
}

export interface CourseTeacherAssignment {
  mapping_id: string
  course_id: string
  course_name: string
  teacher_id: string
  teacher_name: string
  batch_id: string
  active: boolean
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

export type QuestionType = 'rating' | 'single_select' | 'multi_select' | 'text' | 'textarea'
export type QuestionScope = 'student_info' | 'course' | 'teacher' | 'overall'
export type ConditionOperator = 'lte' | 'lt' | 'gte' | 'gt' | 'eq' | 'neq' | 'includes' | 'answered'
export type TextValidation = 'none' | 'bd_mobile' | 'phone_or_text' | 'facebook' | 'email'

export interface QuestionCondition {
  /** Key of another question in the same scope. */
  key: string
  operator: ConditionOperator
  value?: string | number
}

export interface FormQuestion {
  question_id: string
  key: string
  label: string
  help_text: string
  placeholder: string
  type: QuestionType
  scope: QuestionScope
  required: boolean
  options: string[]
  condition: QuestionCondition | null
  validation: TextValidation
  active: boolean
  order: number
  /** Core questions whose key/type/scope cannot change and cannot be deleted. */
  locked: boolean
  created_at: ISODateString
  updated_at: ISODateString
}

export type AnswerValue = number | string | string[]
export type Answers = Record<string, AnswerValue | undefined>

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type DuplicateMode = 'block' | 'allow'
export type DuplicateScope = 'course' | 'submission'

export interface AppSettings {
  general: {
    siteTitle: string
    formTitle: string
    logoUrl: string
    introText: string
    thankYouText: string
    estimatedTime: string
    privacyNote: string
  }
  form: {
    feedbackOpen: boolean
    closedMessage: string
    duplicateMode: DuplicateMode
    duplicateScope: DuplicateScope
    duplicateCompareMobile: boolean
    allowAdminReset: boolean
    autosaveEnabled: boolean
    showReviewPage: boolean
    directFormsEnabled: boolean
    liveCourseSheetAppend: boolean
    timezone: string
  }
  google: {
    /** Optional override of GOOGLE_DRIVE_FOLDER_ID for new spreadsheets. */
    driveFolderId: string
  }
  reports: {
    defaultPdfTitle: string
    institutionName: string
    includeLogo: boolean
    includeComments: boolean
    includeCharts: boolean
  }
}

/** One row of the 11_Settings tab. */
export interface AdminSetting {
  key: string
  value: string
  updated_at: ISODateString
}

/** Settings a student's browser is allowed to see. */
export interface PublicSettings {
  general: AppSettings['general']
  form: Pick<
    AppSettings['form'],
    'feedbackOpen' | 'closedMessage' | 'autosaveEnabled' | 'showReviewPage' | 'directFormsEnabled'
  >
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export type SubmissionStatus = 'submitted' | 'reset' | 'void'
export type SourceForm = 'master' | 'direct'

export interface Student {
  student_uuid: string
  name: string
  batch_id: string
  batch_name: string
  school_name: string
  mobile_number: string
  facebook_id: string
  website_login_number: string
  first_submission_at: ISODateString
  latest_submission_at: ISODateString
}

export interface Submission {
  submission_id: string
  student_uuid: string
  batch_id: string
  selected_course_ids: string[]
  status: SubmissionStatus
  submitted_at: ISODateString
  source_form: SourceForm
  direct_course_id: string
  user_agent_optional: string
  admin_notes_optional: string
  /** Answers to admin-added student-info questions. */
  extra: Answers
}

export interface CourseResponse {
  submission_id: string
  student_uuid: string
  batch_id: string
  course_id: string
  course_name: string
  answers: Answers
  submitted_at: ISODateString
}

export interface TeacherResponse {
  submission_id: string
  student_uuid: string
  batch_id: string
  course_id: string
  course_name: string
  teacher_id: string
  teacher_name: string
  answers: Answers
  submitted_at: ISODateString
}

export interface CourseComment {
  comment_id: string
  submission_id: string
  student_uuid: string
  batch_id: string
  course_id: string
  course_name: string
  comment: string
  submitted_at: ISODateString
}

export interface OverallFeedback {
  submission_id: string
  student_uuid: string
  batch_id: string
  answers: Answers
  submitted_at: ISODateString
}

// ---------------------------------------------------------------------------
// Public form config & submission payload
// ---------------------------------------------------------------------------

export interface PublicCourse {
  course_id: string
  course_name: string
  short_name: string
  slug: string
  batches: string[]
  form_enabled: boolean
  allow_other_courses: boolean
}

export interface PublicTeacher {
  teacher_id: string
  name: string
  photo_url: string
}

export interface PublicFormConfig {
  settings: PublicSettings
  batches: Array<Pick<Batch, 'batch_id' | 'batch_name'>>
  courses: PublicCourse[]
  teachers: PublicTeacher[]
  assignments: Array<Pick<CourseTeacherAssignment, 'course_id' | 'teacher_id' | 'batch_id'>>
  questions: FormQuestion[]
}

export interface SubmissionCoursePayload {
  course_id: string
  answers: Answers
  teachers: Array<{ teacher_id: string; answers: Answers }>
}

export interface SubmissionPayload {
  submission_id: string
  source_form: SourceForm
  direct_course_slug?: string
  student: Answers
  courses: SubmissionCoursePayload[]
  overall: Answers
  /** Honeypot — must stay empty. */
  website?: string
}

export interface SubmissionResult {
  submission_id: string
  submitted_at: ISODateString
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export interface ReportFilter {
  batch_id?: string
  course_id?: string
  teacher_id?: string
  /** YYYY-MM-DD (inclusive, in the configured timezone) */
  from?: string
  to?: string
  min_rating?: number
  max_rating?: number
  course_pace?: string
  improvement_reason?: string
}

export interface RatingMetric {
  key: string
  label: string
  average: number | null
  count: number
  /** counts for 1..5 stars (index 0 = 1 star) */
  distribution: number[]
}

export interface OptionDistribution {
  key: string
  label: string
  type: 'single_select' | 'multi_select'
  total: number
  options: Array<{ option: string; count: number; percent: number }>
}

export interface TrendPoint {
  date: string
  responses: number
  average: number | null
}

export interface ReportComment {
  course_id: string
  course_name: string
  batch_name: string
  comment: string
  submitted_at: string
}

export interface ExportTable {
  name: string
  columns: string[]
  rows: Array<Array<string | number>>
}

export interface MetricColumn {
  key: string
  label: string
}

export interface GroupBreakdown {
  id: string
  name: string
  responses: number
  overall: number | null
  metrics: Record<string, number | null>
}

export interface CourseReport {
  kind: 'course'
  title: string
  course: { course_id: string; course_name: string; short_name: string }
  batch_name: string
  filters: ReportFilter
  generated_at: string
  total_responses: number
  overall: RatingMetric | null
  metrics: RatingMetric[]
  distributions: OptionDistribution[]
  teachers: GroupBreakdown[]
  teacher_columns: MetricColumn[]
  batch_comparison: GroupBreakdown[]
  trend: TrendPoint[]
  comments: ReportComment[]
  tables: ExportTable[]
}

export interface TeacherReport {
  kind: 'teacher'
  title: string
  teacher: { teacher_id: string; name: string; photo_url: string }
  course_name: string
  batch_name: string
  filters: ReportFilter
  generated_at: string
  total_responses: number
  overall: RatingMetric | null
  metrics: RatingMetric[]
  distributions: OptionDistribution[]
  course_breakdown: GroupBreakdown[]
  batch_breakdown: GroupBreakdown[]
  trend: TrendPoint[]
  comments: ReportComment[]
  tables: ExportTable[]
}

export interface BatchReport {
  kind: 'batch'
  title: string
  batch_name: string
  filters: ReportFilter
  generated_at: string
  total_submissions: number
  total_students: number
  course_average: number | null
  teacher_average: number | null
  program: RatingMetric | null
  program_distributions: OptionDistribution[]
  courses: GroupBreakdown[]
  course_columns: MetricColumn[]
  teachers: GroupBreakdown[]
  teacher_columns: MetricColumn[]
  trend: TrendPoint[]
  suggestions: ReportComment[]
  tables: ExportTable[]
}

export interface CustomReport {
  kind: 'custom'
  title: string
  filters: ReportFilter
  generated_at: string
  course_rows: number
  teacher_rows: number
  course_overall: number | null
  teacher_overall: number | null
  metrics: RatingMetric[]
  distributions: OptionDistribution[]
  tables: ExportTable[]
}

export type AnyReport = CourseReport | TeacherReport | BatchReport | CustomReport

export interface AdminSummary {
  generated_at: string
  total_responses: number
  batch_counts: Array<{ batch_id: string; batch_name: string; responses: number }>
  active_courses: number
  active_teachers: number
  average_course_rating: number | null
  average_teacher_rating: number | null
  responses_today: number
  responses_this_week: number
  responses_over_time: TrendPoint[]
  course_averages: GroupBreakdown[]
  teacher_averages: GroupBreakdown[]
  batch_comparison: Array<{
    batch_id: string
    batch_name: string
    responses: number
    course_average: number | null
    teacher_average: number | null
  }>
}

// ---------------------------------------------------------------------------
// Admin payloads
// ---------------------------------------------------------------------------

export type StorageKind = 'google' | 'local'

export interface StorageStatus {
  adapter: StorageKind
  configured: boolean
  master_spreadsheet_id: string
  master_spreadsheet_url: string
  master_title: string
  master_source: 'settings' | 'env' | 'local' | 'none'
  tabs_ok: boolean
  missing_tabs: string[]
  drive_folder_id: string
  drive_folder_ok: boolean | null
  drive_folder_name: string
  auth_mode: 'service_account' | 'oauth' | 'none' | 'local'
  service_account_email: string
  error: string
}

export interface AdminConfig {
  batches: Batch[]
  courses: CourseWithTeachers[]
  teachers: TeacherWithAssignments[]
  assignments: CourseTeacherAssignment[]
  questions: FormQuestion[]
  settings: AppSettings
  storage: Pick<StorageStatus, 'adapter' | 'configured'>
}

export interface StudentSummary extends Student {
  submissions: number
  last_status: SubmissionStatus | ''
  course_ids: string[]
}

export interface StudentDetail {
  student: Student
  submissions: Submission[]
  course_responses: CourseResponse[]
  teacher_responses: TeacherResponse[]
  comments: CourseComment[]
  overall: OverallFeedback[]
}

export interface ResponseListItem {
  submission: Submission
  student: Pick<Student, 'student_uuid' | 'name' | 'mobile_number' | 'website_login_number' | 'school_name'> | null
  course_names: string[]
  overall_program_rating: number | null
}

export interface CourseSheetResult {
  course_id: string
  course_name: string
  ok: boolean
  status: 'created' | 'exists' | 'synced' | 'skipped' | 'failed'
  message: string
  sheet_url: string
}
