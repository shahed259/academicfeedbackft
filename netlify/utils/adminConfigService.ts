/** Admin mutations for courses, teachers, batches, questions and settings. */
import type {
  AdminConfig,
  AppSettings,
  Batch,
  Course,
  CourseTeacherAssignment,
  FormQuestion,
  Teacher,
} from '../../src/types'
import type { CourseInput, QuestionInput, TeacherInput } from '../../src/schemas/admin'
import { SEED_QUESTIONS, mappingId } from '../../src/data/seed'
import { CORE_KEYS } from '../../src/lib/core/constants'
import { randomId, slugify, uniqueSlug } from '../../src/lib/core/strings'
import { AppError } from './errors'
import { configWriter, loadConfig, type ConfigSnapshot } from './repositories/configRepository'
import { storageAdapter } from './env'
import type { TableStore } from './tableStore'

const now = () => new Date().toISOString()
const IDENTITY_KEYS = new Set<string>([CORE_KEYS.studentName, CORE_KEYS.batch, CORE_KEYS.websiteLogin])

export function toAdminConfig(config: ConfigSnapshot): AdminConfig {
  const active = config.assignments.filter((a) => a.active)
  return {
    batches: config.batches,
    courses: config.courses.map((c) => ({
      ...c,
      teacher_ids: [...new Set(active.filter((a) => a.course_id === c.course_id).map((a) => a.teacher_id))],
    })),
    teachers: config.teachers.map((t) => {
      const mine = active.filter((a) => a.teacher_id === t.teacher_id)
      return {
        ...t,
        assigned_courses: [...new Set(mine.map((a) => a.course_id))],
        assigned_batches: [...new Set(mine.map((a) => a.batch_id))],
      }
    }),
    assignments: config.assignments,
    questions: config.questions,
    settings: config.settings,
    storage: { adapter: storageAdapter(), configured: true },
  }
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

function assignmentsForCourse(
  course: Course,
  teachersByBatch: Record<string, string[]>,
  config: ConfigSnapshot,
): CourseTeacherAssignment[] {
  const teacherById = new Map(config.teachers.map((t) => [t.teacher_id, t]))
  const out: CourseTeacherAssignment[] = []
  for (const batchId of course.batches) {
    for (const teacherId of new Set(teachersByBatch[batchId] ?? [])) {
      const teacher = teacherById.get(teacherId)
      if (!teacher) throw new AppError('VALIDATION', `Unknown teacher "${teacherId}".`)
      out.push({
        mapping_id: mappingId(course.course_id, teacherId, batchId),
        course_id: course.course_id,
        course_name: course.course_name,
        teacher_id: teacherId,
        teacher_name: teacher.name,
        batch_id: batchId,
        active: true,
      })
    }
  }
  return out
}

function checkBatches(ids: string[], config: ConfigSnapshot) {
  const known = new Set(config.batches.map((b) => b.batch_id))
  const bad = ids.find((id) => !known.has(id))
  if (bad) throw new AppError('VALIDATION', `Unknown batch "${bad}".`)
}

function resolveSlug(input: string, name: string, config: ConfigSnapshot, exceptCourseId?: string): string {
  const taken = config.courses.filter((c) => c.course_id !== exceptCourseId).map((c) => c.custom_form_slug)
  if (input) {
    if (taken.includes(input)) throw new AppError('CONFLICT', `The form link /f/${input} is already used by another course.`)
    return input
  }
  return uniqueSlug(slugify(name, 'course'), taken)
}

function checkCourseName(name: string, config: ConfigSnapshot, exceptCourseId?: string) {
  const clash = config.courses.find((c) => c.course_id !== exceptCourseId && c.course_name.trim().toLowerCase() === name.trim().toLowerCase())
  if (clash) throw new AppError('CONFLICT', `A course named "${clash.course_name}" already exists.`)
}

export async function createCourse(store: TableStore, data: CourseInput): Promise<Course> {
  const config = await loadConfig(store, { fresh: true })
  checkCourseName(data.course_name, config)
  checkBatches(data.batches, config)
  const courseId = uniqueSlug(slugify(data.course_name, 'course'), config.courses.map((c) => c.course_id))
  const course: Course = {
    course_id: courseId,
    course_name: data.course_name,
    short_name: data.short_name || data.course_name,
    active: data.active,
    batches: data.batches,
    custom_form_slug: resolveSlug(data.custom_form_slug, data.course_name, config),
    form_enabled: data.form_enabled,
    allow_other_courses: data.allow_other_courses,
    order: Math.max(0, ...config.courses.map((c) => c.order)) + 1,
    sheet_id: '',
    sheet_url: '',
    sheet_synced_at: '',
    created_at: now(),
    updated_at: now(),
  }
  const assignments = assignmentsForCourse(course, data.teachers_by_batch, config)
  await configWriter.courses(store, [...config.courses, course])
  await configWriter.assignments(store, [...config.assignments, ...assignments])
  return course
}

export async function updateCourse(store: TableStore, courseId: string, data: CourseInput): Promise<Course> {
  const config = await loadConfig(store, { fresh: true })
  const existing = config.courses.find((c) => c.course_id === courseId)
  if (!existing) throw new AppError('NOT_FOUND', 'Course not found.')
  checkCourseName(data.course_name, config, courseId)
  checkBatches(data.batches, config)
  const course: Course = {
    ...existing,
    course_name: data.course_name,
    short_name: data.short_name || data.course_name,
    active: data.active,
    batches: data.batches,
    custom_form_slug: resolveSlug(data.custom_form_slug, data.course_name, config, courseId),
    form_enabled: data.form_enabled,
    allow_other_courses: data.allow_other_courses,
    updated_at: now(),
  }
  const assignments = assignmentsForCourse(course, data.teachers_by_batch, config)
  await configWriter.courses(store, config.courses.map((c) => (c.course_id === courseId ? course : c)))
  await configWriter.assignments(store, [...config.assignments.filter((a) => a.course_id !== courseId), ...assignments])
  return course
}

export async function patchCourse(store: TableStore, courseId: string, patch: Partial<Pick<Course, 'active' | 'form_enabled' | 'allow_other_courses'>>) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.courses.some((c) => c.course_id === courseId)) throw new AppError('NOT_FOUND', 'Course not found.')
  await configWriter.courses(
    store,
    config.courses.map((c) => (c.course_id === courseId ? { ...c, ...patch, updated_at: now() } : c)),
  )
}

export async function duplicateCourse(store: TableStore, courseId: string): Promise<Course> {
  const config = await loadConfig(store, { fresh: true })
  const source = config.courses.find((c) => c.course_id === courseId)
  if (!source) throw new AppError('NOT_FOUND', 'Course not found.')
  const name = `${source.course_name} (Copy)`
  const course: Course = {
    ...source,
    course_id: uniqueSlug(`${source.course_id}-copy`, config.courses.map((c) => c.course_id)),
    course_name: name,
    custom_form_slug: uniqueSlug(`${source.custom_form_slug}-copy`, config.courses.map((c) => c.custom_form_slug)),
    active: false,
    order: Math.max(0, ...config.courses.map((c) => c.order)) + 1,
    sheet_id: '',
    sheet_url: '',
    sheet_synced_at: '',
    created_at: now(),
    updated_at: now(),
  }
  const copies = config.assignments
    .filter((a) => a.course_id === courseId)
    .map((a) => ({ ...a, mapping_id: mappingId(course.course_id, a.teacher_id, a.batch_id), course_id: course.course_id, course_name: name }))
  await configWriter.courses(store, [...config.courses, course])
  await configWriter.assignments(store, [...config.assignments, ...copies])
  return course
}

export async function deleteCourse(store: TableStore, courseId: string) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.courses.some((c) => c.course_id === courseId)) throw new AppError('NOT_FOUND', 'Course not found.')
  await configWriter.courses(store, config.courses.filter((c) => c.course_id !== courseId))
  await configWriter.assignments(store, config.assignments.filter((a) => a.course_id !== courseId))
}

function reorder<T extends { order: number }>(items: T[], ids: string[], idOf: (t: T) => string): T[] {
  const pos = new Map(ids.map((id, i) => [id, i + 1]))
  const rest = items.filter((t) => !pos.has(idOf(t))).sort((a, b) => a.order - b.order)
  return items.map((t) => ({
    ...t,
    order: pos.get(idOf(t)) ?? ids.length + rest.indexOf(t) + 1,
    updated_at: now(),
  }))
}

export async function reorderCourses(store: TableStore, ids: string[]) {
  const config = await loadConfig(store, { fresh: true })
  await configWriter.courses(store, reorder(config.courses, ids, (c) => c.course_id))
}

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------

function teacherAssignments(teacher: Teacher, byCourse: Record<string, string[]>, config: ConfigSnapshot): CourseTeacherAssignment[] {
  const out: CourseTeacherAssignment[] = []
  for (const [courseId, batchIds] of Object.entries(byCourse)) {
    const course = config.courses.find((c) => c.course_id === courseId)
    if (!course) throw new AppError('VALIDATION', `Unknown course "${courseId}".`)
    for (const batchId of new Set(batchIds)) {
      if (!course.batches.includes(batchId)) continue
      out.push({
        mapping_id: mappingId(courseId, teacher.teacher_id, batchId),
        course_id: courseId,
        course_name: course.course_name,
        teacher_id: teacher.teacher_id,
        teacher_name: teacher.name,
        batch_id: batchId,
        active: true,
      })
    }
  }
  return out
}

export async function createTeacher(store: TableStore, data: TeacherInput): Promise<Teacher> {
  const config = await loadConfig(store, { fresh: true })
  const base = slugify(data.name.replace(/\s+sir$/i, '').replace(/\s+(madam|miss|mam)$/i, ''), 'teacher')
  const teacher: Teacher = {
    teacher_id: uniqueSlug(base, config.teachers.map((t) => t.teacher_id)),
    name: data.name,
    photo_url: data.photo_url,
    active: data.active,
    order: Math.max(0, ...config.teachers.map((t) => t.order)) + 1,
    created_at: now(),
    updated_at: now(),
  }
  const assignments = teacherAssignments(teacher, data.assignments, config)
  await configWriter.teachers(store, [...config.teachers, teacher])
  if (assignments.length) await configWriter.assignments(store, [...config.assignments, ...assignments])
  return teacher
}

export async function updateTeacher(store: TableStore, teacherId: string, data: TeacherInput): Promise<Teacher> {
  const config = await loadConfig(store, { fresh: true })
  const existing = config.teachers.find((t) => t.teacher_id === teacherId)
  if (!existing) throw new AppError('NOT_FOUND', 'Teacher not found.')
  const teacher: Teacher = { ...existing, name: data.name, photo_url: data.photo_url, active: data.active, updated_at: now() }
  const assignments = teacherAssignments(teacher, data.assignments, config)
  await configWriter.teachers(store, config.teachers.map((t) => (t.teacher_id === teacherId ? teacher : t)))
  await configWriter.assignments(store, [...config.assignments.filter((a) => a.teacher_id !== teacherId), ...assignments])
  return teacher
}

export async function patchTeacher(store: TableStore, teacherId: string, patch: Partial<Pick<Teacher, 'active' | 'photo_url'>>) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.teachers.some((t) => t.teacher_id === teacherId)) throw new AppError('NOT_FOUND', 'Teacher not found.')
  await configWriter.teachers(
    store,
    config.teachers.map((t) => (t.teacher_id === teacherId ? { ...t, ...patch, updated_at: now() } : t)),
  )
}

export async function deleteTeacher(store: TableStore, teacherId: string) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.teachers.some((t) => t.teacher_id === teacherId)) throw new AppError('NOT_FOUND', 'Teacher not found.')
  await configWriter.teachers(store, config.teachers.filter((t) => t.teacher_id !== teacherId))
  await configWriter.assignments(store, config.assignments.filter((a) => a.teacher_id !== teacherId))
}

export async function reorderTeachers(store: TableStore, ids: string[]) {
  const config = await loadConfig(store, { fresh: true })
  await configWriter.teachers(store, reorder(config.teachers, ids, (t) => t.teacher_id))
}

// ---------------------------------------------------------------------------
// Batches
// ---------------------------------------------------------------------------

function copySetup(config: ConfigSnapshot, sourceId: string, targetId: string) {
  const courses = config.courses.map((c) =>
    c.batches.includes(sourceId) && !c.batches.includes(targetId) ? { ...c, batches: [...c.batches, targetId], updated_at: now() } : c,
  )
  const existing = new Set(config.assignments.map((a) => a.mapping_id))
  const copies = config.assignments
    .filter((a) => a.batch_id === sourceId)
    .map((a) => ({ ...a, batch_id: targetId, mapping_id: mappingId(a.course_id, a.teacher_id, targetId) }))
    .filter((a) => !existing.has(a.mapping_id))
  return { courses, assignments: [...config.assignments, ...copies], copied: copies.length }
}

export async function createBatch(store: TableStore, data: { batch_name: string; active: boolean }, copyFrom?: string): Promise<Batch> {
  const config = await loadConfig(store, { fresh: true })
  if (config.batches.some((b) => b.batch_name.toLowerCase() === data.batch_name.toLowerCase())) {
    throw new AppError('CONFLICT', 'A batch with this name already exists.')
  }
  const batch: Batch = {
    batch_id: uniqueSlug(slugify(data.batch_name, 'batch'), config.batches.map((b) => b.batch_id)),
    batch_name: data.batch_name,
    active: data.active,
    order: Math.max(0, ...config.batches.map((b) => b.order)) + 1,
    created_at: now(),
    updated_at: now(),
  }
  await configWriter.batches(store, [...config.batches, batch])
  if (copyFrom) {
    if (!config.batches.some((b) => b.batch_id === copyFrom)) throw new AppError('VALIDATION', 'Unknown source batch.')
    const next = copySetup(config, copyFrom, batch.batch_id)
    await configWriter.courses(store, next.courses)
    await configWriter.assignments(store, next.assignments)
  }
  return batch
}

export async function updateBatch(store: TableStore, batchId: string, data: { batch_name: string; active: boolean }) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.batches.some((b) => b.batch_id === batchId)) throw new AppError('NOT_FOUND', 'Batch not found.')
  await configWriter.batches(
    store,
    config.batches.map((b) => (b.batch_id === batchId ? { ...b, ...data, updated_at: now() } : b)),
  )
}

export async function copyBatchSetup(store: TableStore, sourceId: string, targetId: string) {
  const config = await loadConfig(store, { fresh: true })
  if (sourceId === targetId) throw new AppError('VALIDATION', 'Choose two different batches.')
  if (!config.batches.some((b) => b.batch_id === sourceId) || !config.batches.some((b) => b.batch_id === targetId)) {
    throw new AppError('NOT_FOUND', 'Batch not found.')
  }
  const next = copySetup(config, sourceId, targetId)
  await configWriter.courses(store, next.courses)
  await configWriter.assignments(store, next.assignments)
  return { copied_assignments: next.copied }
}

export async function deleteBatch(store: TableStore, batchId: string, hasResponses: boolean) {
  const config = await loadConfig(store, { fresh: true })
  if (!config.batches.some((b) => b.batch_id === batchId)) throw new AppError('NOT_FOUND', 'Batch not found.')
  if (hasResponses) {
    throw new AppError('CONFLICT', 'This batch already has responses. Disable it instead of deleting, so reports stay complete.')
  }
  await configWriter.batches(store, config.batches.filter((b) => b.batch_id !== batchId))
  await configWriter.courses(
    store,
    config.courses.map((c) => (c.batches.includes(batchId) ? { ...c, batches: c.batches.filter((x) => x !== batchId) } : c)),
  )
  await configWriter.assignments(store, config.assignments.filter((a) => a.batch_id !== batchId))
}

export async function reorderBatches(store: TableStore, ids: string[]) {
  const config = await loadConfig(store, { fresh: true })
  await configWriter.batches(store, reorder(config.batches, ids, (b) => b.batch_id))
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

function checkCondition(q: QuestionInput, config: ConfigSnapshot, selfId?: string) {
  if (!q.condition) return
  const target = config.questions.find((x) => x.scope === q.scope && x.key === q.condition!.key && x.question_id !== selfId)
  if (!target) throw new AppError('VALIDATION', 'The condition must refer to another question in the same section.')
}

export async function createQuestion(store: TableStore, data: QuestionInput): Promise<FormQuestion> {
  const config = await loadConfig(store, { fresh: true })
  if (config.questions.some((q) => q.scope === data.scope && q.key === data.key)) {
    throw new AppError('CONFLICT', `The key "${data.key}" is already used in this section.`)
  }
  checkCondition(data, config)
  const question: FormQuestion = {
    question_id: randomId('q', 10),
    ...data,
    options: data.type === 'single_select' || data.type === 'multi_select' ? data.options : [],
    validation: data.type === 'text' ? data.validation : 'none',
    order: Math.max(0, ...config.questions.filter((q) => q.scope === data.scope).map((q) => q.order)) + 1,
    locked: false,
    created_at: now(),
    updated_at: now(),
  }
  await configWriter.questions(store, [...config.questions, question])
  return question
}

export async function updateQuestion(store: TableStore, questionId: string, data: QuestionInput): Promise<FormQuestion> {
  const config = await loadConfig(store, { fresh: true })
  const existing = config.questions.find((q) => q.question_id === questionId)
  if (!existing) throw new AppError('NOT_FOUND', 'Question not found.')
  let next: FormQuestion
  if (existing.locked) {
    // Core question: key, type, scope and validation stay fixed.
    next = {
      ...existing,
      label: data.label,
      help_text: data.help_text,
      placeholder: data.placeholder,
      required: IDENTITY_KEYS.has(existing.key) ? true : data.required,
      active: IDENTITY_KEYS.has(existing.key) ? true : data.active,
      options: existing.key === CORE_KEYS.batch ? [] : data.options,
      condition: data.condition,
      updated_at: now(),
    }
  } else {
    if (config.questions.some((q) => q.scope === data.scope && q.key === data.key && q.question_id !== questionId)) {
      throw new AppError('CONFLICT', `The key "${data.key}" is already used in this section.`)
    }
    next = {
      ...existing,
      ...data,
      options: data.type === 'single_select' || data.type === 'multi_select' ? data.options : [],
      validation: data.type === 'text' ? data.validation : 'none',
      updated_at: now(),
    }
  }
  checkCondition({ ...data, scope: next.scope }, config, questionId)
  await configWriter.questions(store, config.questions.map((q) => (q.question_id === questionId ? next : q)))
  return next
}

export async function patchQuestion(store: TableStore, questionId: string, patch: { active?: boolean; required?: boolean }) {
  const config = await loadConfig(store, { fresh: true })
  const q = config.questions.find((x) => x.question_id === questionId)
  if (!q) throw new AppError('NOT_FOUND', 'Question not found.')
  if (IDENTITY_KEYS.has(q.key) && (patch.active === false || patch.required === false)) {
    throw new AppError('VALIDATION', 'Name, Batch and Website Login Number are needed to identify students and must stay required.')
  }
  await configWriter.questions(
    store,
    config.questions.map((x) => (x.question_id === questionId ? { ...x, ...patch, updated_at: now() } : x)),
  )
}

export async function deleteQuestion(store: TableStore, questionId: string) {
  const config = await loadConfig(store, { fresh: true })
  const q = config.questions.find((x) => x.question_id === questionId)
  if (!q) throw new AppError('NOT_FOUND', 'Question not found.')
  if (q.locked) throw new AppError('VALIDATION', 'Core questions cannot be deleted — deactivate them instead.')
  const dependents = config.questions.filter((x) => x.scope === q.scope && x.condition?.key === q.key)
  if (dependents.length) {
    throw new AppError('VALIDATION', `Other questions depend on this one (${dependents.map((d) => d.key).join(', ')}). Remove their conditions first.`)
  }
  await configWriter.questions(store, config.questions.filter((x) => x.question_id !== questionId))
}

export async function reorderQuestions(store: TableStore, scope: FormQuestion['scope'], ids: string[]) {
  const config = await loadConfig(store, { fresh: true })
  const inScope = config.questions.filter((q) => q.scope === scope)
  const reordered = reorder(inScope, ids, (q) => q.question_id)
  await configWriter.questions(store, [...config.questions.filter((q) => q.scope !== scope), ...reordered])
}

/** Re-adds any seeded default question (by key) that is missing from a section. */
export async function restoreDefaultQuestions(store: TableStore, scope: FormQuestion['scope']) {
  const config = await loadConfig(store, { fresh: true })
  const have = new Set(config.questions.filter((q) => q.scope === scope).map((q) => q.key))
  let order = Math.max(0, ...config.questions.filter((q) => q.scope === scope).map((q) => q.order))
  const missing = SEED_QUESTIONS.filter((q) => q.scope === scope && !have.has(q.key)).map((q) => ({
    ...q,
    order: ++order,
    created_at: now(),
    updated_at: now(),
  }))
  if (missing.length) await configWriter.questions(store, [...config.questions, ...missing])
  return { restored: missing.length }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function saveSettings(store: TableStore, settings: AppSettings) {
  await configWriter.settings(store, settings)
}
