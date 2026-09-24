/** Reads/writes the configurable entities stored in the master spreadsheet metadata tabs. */
import type {
  AppSettings,
  Batch,
  Course,
  CourseTeacherAssignment,
  FormQuestion,
  QuestionCondition,
  Teacher,
} from '../../../src/types'
import { DEFAULT_SETTINGS } from '../../../src/data/seed'
import { AppError } from '../errors'
import { bool, joinList, jsonCell, list, num, str } from '../cells'
import { TABS } from '../schema'
import type { Row, TableStore } from '../tableStore'

export interface ConfigSnapshot {
  batches: Batch[]
  courses: Course[]
  teachers: Teacher[]
  assignments: CourseTeacherAssignment[]
  questions: FormQuestion[]
  settings: AppSettings
  /** True when the metadata tabs contain data (the sheet was initialized). */
  initialized: boolean
}

const CACHE_TTL = 15_000
const cache = new Map<string, { snapshot: ConfigSnapshot; at: number }>()

export function invalidateConfig(spreadsheetId?: string): void {
  if (spreadsheetId) cache.delete(spreadsheetId)
  else cache.clear()
}

// ---------------------------------------------------------------------------
// Row converters
// ---------------------------------------------------------------------------

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order

export const batchFromRow = (r: Row): Batch => ({
  batch_id: str(r.batch_id),
  batch_name: str(r.batch_name),
  active: bool(r.active, true),
  order: num(r.order),
  created_at: str(r.created_at),
  updated_at: str(r.updated_at),
})
export const batchToRow = (b: Batch): Row => ({ ...b })

export const courseFromRow = (r: Row): Course => ({
  course_id: str(r.course_id),
  course_name: str(r.course_name),
  short_name: str(r.short_name),
  active: bool(r.active, true),
  batches: list(r.batches),
  custom_form_slug: str(r.custom_form_slug) || str(r.course_id),
  form_enabled: bool(r.form_enabled, true),
  allow_other_courses: bool(r.allow_other_courses, false),
  order: num(r.order),
  sheet_id: str(r.sheet_id),
  sheet_url: str(r.sheet_url),
  sheet_synced_at: str(r.sheet_synced_at),
  created_at: str(r.created_at),
  updated_at: str(r.updated_at),
})
export const courseToRow = (c: Course): Row => ({ ...c, batches: joinList(c.batches) })

export const teacherFromRow = (r: Row): Teacher => ({
  teacher_id: str(r.teacher_id),
  name: str(r.name),
  photo_url: str(r.photo_url),
  active: bool(r.active, true),
  order: num(r.order),
  created_at: str(r.created_at),
  updated_at: str(r.updated_at),
})
export const teacherToRow = (t: Teacher): Row => ({ ...t })

export const assignmentFromRow = (r: Row): CourseTeacherAssignment => ({
  mapping_id: str(r.mapping_id),
  course_id: str(r.course_id),
  course_name: str(r.course_name),
  teacher_id: str(r.teacher_id),
  teacher_name: str(r.teacher_name),
  batch_id: str(r.batch_id),
  active: bool(r.active, true),
})
export const assignmentToRow = (a: CourseTeacherAssignment): Row => ({ ...a })

export const questionFromRow = (r: Row): FormQuestion => ({
  question_id: str(r.question_id),
  key: str(r.key),
  label: str(r.label),
  help_text: str(r.help_text),
  placeholder: str(r.placeholder),
  type: (str(r.type) || 'text') as FormQuestion['type'],
  scope: (str(r.scope) || 'course') as FormQuestion['scope'],
  required: bool(r.required, false),
  options: jsonCell<string[]>(r.options, []).map(String),
  condition: jsonCell<QuestionCondition | null>(r.condition, null),
  validation: (str(r.validation) || 'none') as FormQuestion['validation'],
  active: bool(r.active, true),
  order: num(r.order),
  locked: bool(r.locked, false),
  created_at: str(r.created_at),
  updated_at: str(r.updated_at),
})
export const questionToRow = (q: FormQuestion): Row => ({
  ...q,
  options: JSON.stringify(q.options),
  condition: q.condition ? JSON.stringify(q.condition) : '',
})

export function settingsFromRows(rows: Row[]): AppSettings {
  const settings = structuredClone(DEFAULT_SETTINGS)
  const target = settings as unknown as Record<string, Record<string, unknown>>
  for (const r of rows) {
    const [section, field] = str(r.key).split('.')
    if (!section || !field || !(section in target) || !(field in target[section])) continue
    const fallback = target[section][field]
    const parsed = jsonCell<unknown>(r.value, undefined)
    if (parsed !== undefined && typeof parsed === typeof fallback) target[section][field] = parsed
  }
  return settings
}

export function settingsToRows(settings: AppSettings, now: string): Row[] {
  const rows: Row[] = []
  for (const [section, fields] of Object.entries(settings)) {
    for (const [field, value] of Object.entries(fields as Record<string, unknown>)) {
      rows.push({ key: `${section}.${field}`, value: JSON.stringify(value), updated_at: now })
    }
  }
  return rows
}

// ---------------------------------------------------------------------------
// Load / save
// ---------------------------------------------------------------------------

export async function loadConfig(store: TableStore, opts: { fresh?: boolean } = {}): Promise<ConfigSnapshot> {
  const hit = cache.get(store.spreadsheetId)
  if (!opts.fresh && hit && Date.now() - hit.at < CACHE_TTL) return hit.snapshot

  const tables = await store.read([TABS.batches, TABS.courses, TABS.teachers, TABS.map, TABS.questions, TABS.settings])
  const rows = (t: keyof typeof tables) => tables[t].map((r) => r.data)
  const snapshot: ConfigSnapshot = {
    batches: rows(TABS.batches).map(batchFromRow).filter((b) => b.batch_id).sort(byOrder),
    courses: rows(TABS.courses).map(courseFromRow).filter((c) => c.course_id).sort(byOrder),
    teachers: rows(TABS.teachers).map(teacherFromRow).filter((t) => t.teacher_id).sort(byOrder),
    assignments: rows(TABS.map).map(assignmentFromRow).filter((a) => a.course_id && a.teacher_id),
    questions: rows(TABS.questions).map(questionFromRow).filter((q) => q.key).sort(byOrder),
    settings: settingsFromRows(rows(TABS.settings)),
    initialized: tables[TABS.questions].length > 0 && tables[TABS.batches].length > 0,
  }
  cache.set(store.spreadsheetId, { snapshot, at: Date.now() })
  return snapshot
}

async function save(store: TableStore, tab: string, rows: Row[]) {
  await store.replace(tab, rows)
  invalidateConfig(store.spreadsheetId)
}

export const configWriter = {
  batches: (store: TableStore, items: Batch[]) => save(store, TABS.batches, items.map(batchToRow)),
  courses: (store: TableStore, items: Course[]) => save(store, TABS.courses, items.map(courseToRow)),
  teachers: (store: TableStore, items: Teacher[]) => save(store, TABS.teachers, items.map(teacherToRow)),
  assignments: (store: TableStore, items: CourseTeacherAssignment[]) =>
    save(
      store,
      TABS.map,
      [...items]
        .sort((a, b) => a.course_id.localeCompare(b.course_id) || a.batch_id.localeCompare(b.batch_id))
        .map(assignmentToRow),
    ),
  questions: (store: TableStore, items: FormQuestion[]) =>
    save(
      store,
      TABS.questions,
      [...items].sort((a, b) => a.scope.localeCompare(b.scope) || a.order - b.order).map(questionToRow),
    ),
  settings: (store: TableStore, settings: AppSettings) =>
    save(store, TABS.settings, settingsToRows(settings, new Date().toISOString())),
}

/** Loads config and fails with a friendly error if the sheet was never initialized. */
export async function requireConfig(store: TableStore, opts: { fresh?: boolean } = {}): Promise<ConfigSnapshot> {
  const config = await loadConfig(store, opts)
  if (!config.initialized) {
    throw new AppError('NOT_INITIALIZED', 'The feedback system is not set up yet. Admin › Forms & Sheets › Initialize tabs.')
  }
  return config
}
