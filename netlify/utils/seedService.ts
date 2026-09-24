/**
 * Seed utility: creates missing tabs and fills EMPTY metadata tabs with the
 * initial batches, courses, teachers, assignments, questions and settings.
 * Never overwrites tabs that already contain data.
 */
import {
  DEFAULT_SETTINGS,
  SEED_ASSIGNMENTS,
  SEED_BATCHES,
  SEED_COURSES,
  SEED_QUESTIONS,
  SEED_TEACHERS,
} from '../../src/data/seed'
import {
  assignmentToRow,
  batchToRow,
  courseToRow,
  invalidateConfig,
  questionToRow,
  settingsToRows,
  teacherToRow,
} from './repositories/configRepository'
import { ALL_TABS, TABS } from './schema'
import type { Row, TableStore } from './tableStore'

export interface InitializeResult {
  created_tabs: string[]
  seeded_tabs: string[]
  headers_written: string[]
}

export async function initializeMaster(store: TableStore): Promise<InitializeResult> {
  const { created, headersWritten } = await store.ensureTabs(ALL_TABS)
  const now = new Date().toISOString()
  const seeds: Array<[string, Row[]]> = [
    [TABS.batches, SEED_BATCHES.map((b) => batchToRow({ ...b, created_at: now, updated_at: now }))],
    [TABS.courses, SEED_COURSES.map((c) => courseToRow({ ...c, created_at: now, updated_at: now }))],
    [TABS.teachers, SEED_TEACHERS.map((t) => teacherToRow({ ...t, created_at: now, updated_at: now }))],
    [TABS.map, SEED_ASSIGNMENTS.map(assignmentToRow)],
    [TABS.questions, SEED_QUESTIONS.map((q) => questionToRow({ ...q, created_at: now, updated_at: now }))],
    [TABS.settings, settingsToRows(DEFAULT_SETTINGS, now)],
  ]
  const existing = await store.read(seeds.map(([tab]) => tab))
  const seeded: string[] = []
  for (const [tab, rows] of seeds) {
    if (existing[tab].length === 0) {
      await store.replace(tab, rows)
      seeded.push(tab)
    }
  }
  invalidateConfig(store.spreadsheetId)
  return { created_tabs: created, seeded_tabs: seeded, headers_written: headersWritten }
}
