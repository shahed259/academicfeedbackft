/** Master spreadsheet structure. Tab names and base headers are the contract with Google Sheets. */

export const TABS = {
  students: '01_Students',
  submissions: '02_Submissions',
  courseResponses: '03_Course_Responses',
  teacherResponses: '04_Teacher_Responses',
  comments: '05_Comments',
  overall: '06_Overall_Feedback',
  courses: '07_Courses',
  teachers: '08_Teachers',
  map: '09_Course_Teacher_Map',
  batches: '10_Batches',
  settings: '11_Settings',
  questions: '12_Questions',
} as const

export type TabKey = keyof typeof TABS
export type TabName = (typeof TABS)[TabKey]

export const ALL_TABS: TabName[] = Object.values(TABS)
export const RESPONSE_TABS: TabName[] = [
  TABS.students,
  TABS.submissions,
  TABS.courseResponses,
  TABS.teacherResponses,
  TABS.comments,
  TABS.overall,
]
export const CONFIG_TABS: TabName[] = [TABS.courses, TABS.teachers, TABS.map, TABS.batches, TABS.settings, TABS.questions]

/** Metadata columns — every other column of a response tab is a question key. */
export const RESPONSE_META: Partial<Record<TabName, string[]>> = {
  [TABS.submissions]: [
    'submission_id',
    'student_uuid',
    'batch_id',
    'selected_course_ids',
    'status',
    'submitted_at',
    'source_form',
    'direct_course_id',
    'user_agent_optional',
    'admin_notes_optional',
  ],
  [TABS.courseResponses]: ['submission_id', 'student_uuid', 'batch_id', 'course_id', 'course_name', 'submitted_at'],
  [TABS.teacherResponses]: [
    'submission_id',
    'student_uuid',
    'batch_id',
    'course_id',
    'course_name',
    'teacher_id',
    'teacher_name',
    'submitted_at',
  ],
  [TABS.overall]: ['submission_id', 'student_uuid', 'batch_id', 'submitted_at'],
}

/** Base header order (spec columns). New question keys are appended as new columns. */
export const TAB_HEADERS: Record<TabName, string[]> = {
  [TABS.students]: [
    'student_uuid',
    'name',
    'batch_id',
    'batch_name',
    'school_name',
    'mobile_number',
    'facebook_id',
    'website_login_number',
    'first_submission_at',
    'latest_submission_at',
  ],
  [TABS.submissions]: RESPONSE_META[TABS.submissions]!,
  [TABS.courseResponses]: [
    'submission_id',
    'student_uuid',
    'batch_id',
    'course_id',
    'course_name',
    'clarity',
    'content_quality',
    'materials',
    'exam_support',
    'overall_course_rating',
    'course_pace',
    'course_improvement_reasons',
    'submitted_at',
  ],
  [TABS.teacherResponses]: [
    'submission_id',
    'student_uuid',
    'batch_id',
    'course_id',
    'course_name',
    'teacher_id',
    'teacher_name',
    'explanation',
    'engagement',
    'guidance',
    'overall_teacher_rating',
    'teacher_improvement_reasons',
    'submitted_at',
  ],
  [TABS.comments]: ['comment_id', 'submission_id', 'student_uuid', 'batch_id', 'course_id', 'course_name', 'comment', 'submitted_at'],
  [TABS.overall]: [
    'submission_id',
    'student_uuid',
    'batch_id',
    'overall_program_rating',
    'best_aspects',
    'improvement_areas',
    'suggestion',
    'submitted_at',
  ],
  [TABS.courses]: [
    'course_id',
    'course_name',
    'short_name',
    'active',
    'batches',
    'custom_form_slug',
    'form_enabled',
    'allow_other_courses',
    'order',
    'sheet_id',
    'sheet_url',
    'sheet_synced_at',
    'created_at',
    'updated_at',
  ],
  [TABS.teachers]: ['teacher_id', 'name', 'photo_url', 'active', 'order', 'created_at', 'updated_at'],
  [TABS.map]: ['mapping_id', 'course_id', 'course_name', 'teacher_id', 'teacher_name', 'batch_id', 'active'],
  [TABS.batches]: ['batch_id', 'batch_name', 'active', 'order', 'created_at', 'updated_at'],
  [TABS.settings]: ['key', 'value', 'updated_at'],
  [TABS.questions]: [
    'question_id',
    'key',
    'label',
    'type',
    'scope',
    'required',
    'options',
    'condition',
    'validation',
    'help_text',
    'placeholder',
    'active',
    'order',
    'locked',
    'created_at',
    'updated_at',
  ],
}

/** Tabs of a dedicated per-course spreadsheet. */
export const COURSE_SHEET_TABS = {
  summary: 'Summary',
  students: 'Students',
  courseResponses: 'Course_Responses',
  teacherResponses: 'Teacher_Responses',
  comments: 'Comments',
} as const

export const COURSE_SHEET_HEADERS = {
  [COURSE_SHEET_TABS.students]: [
    'submission_id',
    'student_uuid',
    'name',
    'batch_name',
    'school_name',
    'mobile_number',
    'facebook_id',
    'website_login_number',
    'submitted_at',
  ],
  [COURSE_SHEET_TABS.courseResponses]: TAB_HEADERS[TABS.courseResponses],
  [COURSE_SHEET_TABS.teacherResponses]: TAB_HEADERS[TABS.teacherResponses],
  [COURSE_SHEET_TABS.comments]: TAB_HEADERS[TABS.comments],
} as const
