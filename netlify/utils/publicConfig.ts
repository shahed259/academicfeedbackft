import type { PublicFormConfig } from '../../src/types'
import type { ConfigSnapshot } from './repositories/configRepository'

/** Only what a student's browser needs — no sheet IDs, no admin settings. */
export function toPublicConfig(config: ConfigSnapshot): PublicFormConfig {
  const { general, form } = config.settings
  const activeBatches = config.batches.filter((b) => b.active)
  const batchIds = new Set(activeBatches.map((b) => b.batch_id))
  const activeTeachers = config.teachers.filter((t) => t.active)
  const teacherIds = new Set(activeTeachers.map((t) => t.teacher_id))
  const courses = config.courses.filter((c) => c.active)
  const courseIds = new Set(courses.map((c) => c.course_id))
  return {
    settings: {
      general,
      form: {
        feedbackOpen: form.feedbackOpen,
        closedMessage: form.closedMessage,
        autosaveEnabled: form.autosaveEnabled,
        showReviewPage: form.showReviewPage,
        directFormsEnabled: form.directFormsEnabled,
      },
    },
    batches: activeBatches.map(({ batch_id, batch_name }) => ({ batch_id, batch_name })),
    courses: courses.map((c) => ({
      course_id: c.course_id,
      course_name: c.course_name,
      short_name: c.short_name,
      slug: c.custom_form_slug,
      batches: c.batches.filter((b) => batchIds.has(b)),
      form_enabled: c.form_enabled,
      allow_other_courses: c.allow_other_courses,
    })),
    teachers: activeTeachers.map(({ teacher_id, name, photo_url }) => ({ teacher_id, name, photo_url })),
    assignments: config.assignments
      .filter((a) => a.active && batchIds.has(a.batch_id) && teacherIds.has(a.teacher_id) && courseIds.has(a.course_id))
      .map(({ course_id, teacher_id, batch_id }) => ({ course_id, teacher_id, batch_id })),
    questions: config.questions.filter((q) => q.active),
  }
}
