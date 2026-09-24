/** Pure helpers for the student feedback flow (steps, visibility, validation, payload). */
import type { Answers, FormQuestion, PublicCourse, PublicFormConfig, PublicTeacher, SubmissionPayload } from '@/types'
import { CORE_KEYS } from '@/lib/core/constants'
import { questionsForScope, validateAnswers, type ValidationResult } from '@/lib/core/questions'
import type { FeedbackDraft } from '@/lib/draft'

export type FlowMode = { kind: 'master' } | { kind: 'direct'; course: PublicCourse }

export type StepId = 'info' | 'courses' | 'overall' | 'review' | `course:${string}`

export interface FlowContext {
  config: PublicFormConfig
  mode: FlowMode
  draft: FeedbackDraft
}

export function batchIdOf(draft: FeedbackDraft): string {
  return typeof draft.student[CORE_KEYS.batch] === 'string' ? (draft.student[CORE_KEYS.batch] as string) : ''
}

export function coursesForBatch(config: PublicFormConfig, batchId: string): PublicCourse[] {
  return config.courses.filter((c) => c.batches.includes(batchId))
}

export function teachersForCourse(config: PublicFormConfig, courseId: string, batchId: string): PublicTeacher[] {
  const ids = new Set(config.assignments.filter((a) => a.course_id === courseId && a.batch_id === batchId).map((a) => a.teacher_id))
  return config.teachers.filter((t) => ids.has(t.teacher_id))
}

export function scoped(config: PublicFormConfig, scope: FormQuestion['scope']): FormQuestion[] {
  return questionsForScope(config.questions, scope)
}

/** Course questions except the per-course comment, which is rendered last. */
export function courseQuestions(config: PublicFormConfig): { ratings: FormQuestion[]; comment: FormQuestion | undefined } {
  const all = scoped(config, 'course')
  return { ratings: all.filter((q) => q.key !== CORE_KEYS.courseComment), comment: all.find((q) => q.key === CORE_KEYS.courseComment) }
}

export function showCourseSelection(mode: FlowMode): boolean {
  return mode.kind === 'master' || mode.course.allow_other_courses
}

/** Selected courses that are valid for the chosen batch, in admin order. */
export function selectedCourses(ctx: FlowContext): PublicCourse[] {
  const available = coursesForBatch(ctx.config, batchIdOf(ctx.draft))
  const ids = new Set(ctx.draft.selectedCourseIds)
  if (ctx.mode.kind === 'direct') ids.add(ctx.mode.course.course_id)
  if (ctx.mode.kind === 'direct' && !ctx.mode.course.allow_other_courses) {
    return available.filter((c) => c.course_id === (ctx.mode as { course: PublicCourse }).course.course_id)
  }
  return available.filter((c) => ids.has(c.course_id))
}

export function buildSteps(ctx: FlowContext): StepId[] {
  return [
    'info',
    ...(showCourseSelection(ctx.mode) ? (['courses'] as StepId[]) : []),
    ...selectedCourses(ctx).map((c) => `course:${c.course_id}` as StepId),
    'overall',
    ...(ctx.config.settings.form.showReviewPage ? (['review'] as StepId[]) : []),
  ]
}

export interface StepValidation {
  ok: boolean
  errors: Record<string, string>
  message?: string
}

function merge(results: Array<[string, ValidationResult]>): StepValidation {
  const errors: Record<string, string> = {}
  for (const [prefix, r] of results) for (const [k, v] of Object.entries(r.errors)) errors[prefix ? `${prefix}.${k}` : k] = v
  return { ok: Object.keys(errors).length === 0, errors }
}

export function validateStep(step: StepId, ctx: FlowContext): StepValidation {
  const { config, draft, mode } = ctx
  if (step === 'info') {
    const result = merge([['', validateAnswers(scoped(config, 'student_info'), draft.student, { batchIds: config.batches.map((b) => b.batch_id) })]])
    if (result.ok && mode.kind === 'direct' && !mode.course.batches.includes(batchIdOf(draft))) {
      return { ok: false, errors: { [CORE_KEYS.batch]: 'এই Course-টি তোমার Batch-এর জন্য নেই' } }
    }
    return result
  }
  if (step === 'courses') {
    return selectedCourses(ctx).length
      ? { ok: true, errors: {} }
      : { ok: false, errors: {}, message: 'অন্তত একটি Course বেছে নাও' }
  }
  if (step.startsWith('course:')) {
    const courseId = step.slice(7)
    const courseDraft = draft.courses[courseId]
    const { ratings, comment } = courseQuestions(config)
    const results: Array<[string, ValidationResult]> = [
      ['course', validateAnswers(comment ? [...ratings, comment] : ratings, courseDraft?.answers)],
    ]
    for (const t of teachersForCourse(config, courseId, batchIdOf(draft))) {
      results.push([`teacher.${t.teacher_id}`, validateAnswers(scoped(config, 'teacher'), courseDraft?.teachers[t.teacher_id])])
    }
    return merge(results)
  }
  if (step === 'overall') return merge([['', validateAnswers(scoped(config, 'overall'), draft.overall)]])
  return { ok: true, errors: {} }
}

/** Index of the first step that is not complete (the furthest a student may go). */
export function firstIncompleteIndex(steps: StepId[], ctx: FlowContext): number {
  for (let i = 0; i < steps.length; i++) if (!validateStep(steps[i], ctx).ok) return i
  return steps.length - 1
}

export function buildPayload(ctx: FlowContext): SubmissionPayload {
  const batchId = batchIdOf(ctx.draft)
  return {
    submission_id: ctx.draft.submissionId,
    source_form: ctx.mode.kind,
    direct_course_slug: ctx.mode.kind === 'direct' ? ctx.mode.course.slug : undefined,
    student: ctx.draft.student,
    courses: selectedCourses(ctx).map((c) => {
      const d = ctx.draft.courses[c.course_id]
      return {
        course_id: c.course_id,
        answers: d?.answers ?? {},
        teachers: teachersForCourse(ctx.config, c.course_id, batchId).map((t) => ({
          teacher_id: t.teacher_id,
          answers: (d?.teachers[t.teacher_id] ?? {}) as Answers,
        })),
      }
    }),
    overall: ctx.draft.overall,
    website: '',
  }
}

export function stepTitle(step: StepId, ctx: FlowContext): string {
  if (step === 'info') return 'তোমার তথ্য'
  if (step === 'courses') return 'Course নির্বাচন'
  if (step === 'overall') return 'সামগ্রিক মতামত'
  if (step === 'review') return 'একবার দেখে নাও'
  const course = ctx.config.courses.find((c) => `course:${c.course_id}` === step)
  return course?.course_name ?? 'Course'
}
