/**
 * Authoritative server-side validation of a submission against the LIVE
 * configuration (active batches, courses, teacher assignments, questions).
 */
import type { Answers, Course, SubmissionPayload, Teacher } from '../../src/types'
import { CORE_KEYS } from '../../src/lib/core/constants'
import { questionsForScope, validateAnswers } from '../../src/lib/core/questions'
import { AppError } from './errors'
import type { ConfigSnapshot } from './repositories/configRepository'

export interface ValidatedCourse {
  course: Course
  answers: Answers
  comment: string
  teachers: Array<{ teacher: Teacher; answers: Answers }>
}

export interface ValidatedSubmission {
  student: Answers
  batch_id: string
  batch_name: string
  direct_course: Course | null
  courses: ValidatedCourse[]
  overall: Answers
}

function fail(message: string, details: Record<string, unknown>): never {
  throw new AppError('VALIDATION', message, details)
}

/** Teachers (active) assigned to a course for a batch, in configured order. */
export function teachersFor(config: ConfigSnapshot, courseId: string, batchId: string): Teacher[] {
  const ids = new Set(
    config.assignments.filter((a) => a.active && a.course_id === courseId && a.batch_id === batchId).map((a) => a.teacher_id),
  )
  return config.teachers.filter((t) => t.active && ids.has(t.teacher_id))
}

export function coursesForBatch(config: ConfigSnapshot, batchId: string): Course[] {
  return config.courses.filter((c) => c.active && c.batches.includes(batchId))
}

export function validateSubmission(payload: SubmissionPayload, config: ConfigSnapshot): ValidatedSubmission {
  const activeBatches = config.batches.filter((b) => b.active)

  // 1. Student info
  const info = validateAnswers(questionsForScope(config.questions, 'student_info'), payload.student, {
    batchIds: activeBatches.map((b) => b.batch_id),
  })
  if (!info.ok) fail('Please check your information.', { step: 'info', errors: info.errors })
  const batchId = String(info.value[CORE_KEYS.batch] ?? '')
  const batch = activeBatches.find((b) => b.batch_id === batchId)
  if (!batch) fail('Please select your batch.', { step: 'info', errors: { [CORE_KEYS.batch]: 'Batch নির্বাচন করো' } })

  // 2. Direct form rules
  let directCourse: Course | null = null
  if (payload.source_form === 'direct') {
    if (!config.settings.form.directFormsEnabled) throw new AppError('FORM_CLOSED', 'Direct course forms are currently closed.')
    directCourse = config.courses.find((c) => c.custom_form_slug === payload.direct_course_slug) ?? null
    if (!directCourse || !directCourse.active || !directCourse.form_enabled) {
      throw new AppError('FORM_CLOSED', 'This course feedback form is closed.')
    }
    if (!payload.courses.some((c) => c.course_id === directCourse!.course_id)) {
      fail('The course of this form must be included.', { step: 'courses' })
    }
    if (!directCourse.allow_other_courses && payload.courses.length > 1) {
      fail('Only this course can be submitted from this form.', { step: 'courses' })
    }
  }

  // 3. Courses
  const allowed = new Map(coursesForBatch(config, batch.batch_id).map((c) => [c.course_id, c]))
  const seen = new Set<string>()
  const courseQuestions = questionsForScope(config.questions, 'course')
  const teacherQuestions = questionsForScope(config.questions, 'teacher')
  const courses: ValidatedCourse[] = []

  for (const input of payload.courses) {
    const course = allowed.get(input.course_id)
    if (!course) fail('One of the selected courses is not available for your batch.', { step: 'courses', course_id: input.course_id })
    if (seen.has(course.course_id)) fail('A course was selected twice.', { step: 'courses' })
    seen.add(course.course_id)

    const courseResult = validateAnswers(courseQuestions, input.answers)
    if (!courseResult.ok) fail(`Please complete the ${course.course_name} section.`, { step: 'course', course_id: course.course_id, errors: courseResult.errors })

    const comment = String(courseResult.value[CORE_KEYS.courseComment] ?? '')
    delete courseResult.value[CORE_KEYS.courseComment]

    const teacherInputs = new Map(input.teachers.map((t) => [t.teacher_id, t.answers]))
    const teachers = teachersFor(config, course.course_id, batch.batch_id).map((teacher) => {
      const result = validateAnswers(teacherQuestions, teacherInputs.get(teacher.teacher_id))
      if (!result.ok) {
        fail(`Please complete the feedback for ${teacher.name} (${course.course_name}).`, {
          step: 'course',
          course_id: course.course_id,
          teacher_id: teacher.teacher_id,
          errors: result.errors,
        })
      }
      return { teacher, answers: result.value }
    })
    courses.push({ course, answers: courseResult.value, comment, teachers })
  }
  if (!courses.length) fail('Select at least one course.', { step: 'courses' })

  // 4. Overall
  const overall = validateAnswers(questionsForScope(config.questions, 'overall'), payload.overall)
  if (!overall.ok) fail('Please complete the overall feedback.', { step: 'overall', errors: overall.errors })

  return {
    student: info.value,
    batch_id: batch.batch_id,
    batch_name: batch.batch_name,
    direct_course: directCourse,
    courses,
    overall: overall.value,
  }
}
