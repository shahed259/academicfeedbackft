import type { z } from 'zod'
import type {
  AdminConfig,
  AdminSummary,
  AppSettings,
  BatchReport,
  CourseReport,
  CourseSheetResult,
  CustomReport,
  ReportFilter,
  ResponseListItem,
  StorageStatus,
  StudentDetail,
  StudentSummary,
  TeacherReport,
} from '@/types'
import type {
  batchActionSchema,
  courseActionSchema,
  questionActionSchema,
  sheetMasterActionSchema,
  teacherActionSchema,
} from '@/schemas/admin'
import { api } from '@/lib/api'

type Filter = ReportFilter
const q = (f: Filter) => ({ ...f }) as Record<string, string | number | undefined>
const admin = { admin: true } as const

export interface SheetsOverview {
  status: StorageStatus
  courses: Array<{
    course_id: string
    course_name: string
    active: boolean
    slug: string
    form_enabled: boolean
    sheet_id: string
    sheet_url: string
    sheet_synced_at: string
  }>
}

export interface BudgetedResult {
  results: CourseSheetResult[]
  pending: string[]
}

export interface ResponsesQuery {
  batch_id?: string
  course_id?: string
  from?: string
  to?: string
  status?: string
  q?: string
  page?: number
  page_size?: number
}

export const adminApi = {
  session: () => api<{ authenticated: boolean; username: string | null; configured: boolean }>('admin-auth'),
  login: (username: string, password: string) =>
    api<{ authenticated: boolean; username: string }>('admin-auth', { method: 'POST', query: { action: 'login' }, body: { username, password } }),
  logout: () => api<{ ok: boolean }>('admin-auth', { method: 'POST', query: { action: 'logout' }, body: {} }),

  config: (fresh = false) => api<AdminConfig>('admin-config', { ...admin, query: { fresh: fresh ? 1 : undefined } }),
  course: (input: z.input<typeof courseActionSchema>) =>
    api<{ ok: boolean; course?: { course_id: string; custom_form_slug: string; course_name: string }; sheet?: CourseSheetResult | null }>(
      'admin-course',
      { ...admin, method: 'POST', body: input },
    ),
  teacher: (input: z.input<typeof teacherActionSchema>) => api<{ ok: boolean }>('admin-teacher', { ...admin, method: 'POST', body: input }),
  batch: (input: z.input<typeof batchActionSchema>) =>
    api<{ ok: boolean; copied_assignments?: number }>('admin-batch', { ...admin, method: 'POST', body: input }),
  question: (input: z.input<typeof questionActionSchema>) =>
    api<{ ok: boolean; restored?: number }>('admin-question', { ...admin, method: 'POST', body: input }),
  saveSettings: (settings: AppSettings) => api<{ ok: boolean }>('admin-settings', { ...admin, method: 'POST', body: settings }),
  upload: (file: Blob, kind: 'teachers' | 'logo') =>
    api<{ ok: boolean; url: string }>('admin-upload', { ...admin, method: 'POST', rawBody: file, query: { kind } }),

  summary: () => api<AdminSummary>('get-admin-summary', admin),
  courseReport: (f: Filter) => api<CourseReport>('get-course-report', { ...admin, query: q(f) }),
  teacherReport: (f: Filter) => api<TeacherReport>('get-teacher-report', { ...admin, query: q(f) }),
  batchReport: (f: Filter) => api<BatchReport>('get-batch-report', { ...admin, query: q(f) }),
  customReport: (f: Filter) => api<CustomReport>('get-custom-report', { ...admin, query: q(f) }),

  students: (q: string, batch_id?: string) =>
    api<{ total: number; items: StudentSummary[] }>('admin-students', { ...admin, query: { q, batch_id } }),
  student: (uuid: string) => api<StudentDetail>('admin-students', { ...admin, query: { uuid } }),
  resetStudent: (student_uuid: string) =>
    api<{ ok: boolean; reset: number }>('admin-students', { ...admin, method: 'POST', body: { action: 'reset', student_uuid } }),

  responses: (q: ResponsesQuery) =>
    api<{ total: number; page: number; page_size: number; items: ResponseListItem[] }>('admin-responses', {
      ...admin,
      query: q as Record<string, string | number | undefined>,
    }),
  responseAction: (action: 'void' | 'restore' | 'note', submission_id: string, note?: string) =>
    api<{ ok: boolean }>('admin-responses', { ...admin, method: 'POST', body: { action, submission_id, note } }),

  sheets: () => api<SheetsOverview>('admin-sheets', admin),
  sheetAction: (input: z.input<typeof sheetMasterActionSchema>) =>
    api<{ ok: boolean; message?: string; url?: string; seeded_tabs?: string[]; created_tabs?: string[] }>('admin-sheets', {
      ...admin,
      method: 'POST',
      body: input,
    }),
  createCourseSheet: (course_id: string, force = false) =>
    api<CourseSheetResult>('create-course-sheet', { ...admin, method: 'POST', body: { course_id, force } }),
  createAllCourseSheets: (course_ids?: string[]) =>
    api<BudgetedResult>('create-all-course-sheets', { ...admin, method: 'POST', body: { course_ids } }),
  syncCourseSheets: (body: { course_id?: string; course_ids?: string[] }) =>
    api<BudgetedResult>('sync-course-sheet', { ...admin, method: 'POST', body }),
}
