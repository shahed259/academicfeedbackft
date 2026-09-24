import type { QuestionScope, QuestionType } from '../../types'

/** Keys with fixed meaning. Their questions are `locked` (label/options stay editable). */
export const CORE_KEYS = {
  studentName: 'student_name',
  batch: 'batch_id',
  school: 'school_name',
  mobile: 'mobile_number',
  facebook: 'facebook_id',
  websiteLogin: 'website_login_number',
  courseOverall: 'overall_course_rating',
  coursePace: 'course_pace',
  courseImprovement: 'course_improvement_reasons',
  courseComment: 'course_comment',
  teacherOverall: 'overall_teacher_rating',
  teacherImprovement: 'teacher_improvement_reasons',
  programOverall: 'overall_program_rating',
  bestAspects: 'best_aspects',
  improvementAreas: 'improvement_areas',
  suggestion: 'suggestion',
} as const

/** Student-info keys that map to fixed columns of 01_Students. */
export const STUDENT_CORE_KEYS = [
  CORE_KEYS.studentName,
  CORE_KEYS.batch,
  CORE_KEYS.school,
  CORE_KEYS.mobile,
  CORE_KEYS.facebook,
  CORE_KEYS.websiteLogin,
] as const

/** Column names used for row metadata; question keys may not reuse them. */
export const RESERVED_KEYS = new Set([
  'submission_id',
  'student_uuid',
  'course_id',
  'course_name',
  'teacher_id',
  'teacher_name',
  'submitted_at',
  'comment_id',
  'comment',
  'status',
  'source_form',
  'direct_course_id',
  'selected_course_ids',
  'user_agent_optional',
  'admin_notes_optional',
  'name',
  'batch_name',
  'first_submission_at',
  'latest_submission_at',
])

export const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: 'rating', label: 'Star rating (1–5)' },
  { value: 'single_select', label: 'Single select' },
  { value: 'multi_select', label: 'Multi select' },
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Textarea' },
]

export const QUESTION_SCOPES: Array<{ value: QuestionScope; label: string }> = [
  { value: 'student_info', label: 'Student Info' },
  { value: 'course', label: 'Course' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'overall', label: 'Overall' },
]

export const MULTI_VALUE_SEPARATOR = '; '
export const TEXT_MAX = 200
export const TEXTAREA_MAX = 2000
export const DEFAULT_TIMEZONE = 'Asia/Dhaka'

export const RATING_LABELS_BN = ['খুব খারাপ', 'খারাপ', 'মোটামুটি', 'ভালো', 'খুব ভালো'] as const

export const KEY_PATTERN = /^[a-z][a-z0-9_]{1,40}$/
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
