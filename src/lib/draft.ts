/** localStorage autosave for unfinished feedback. Wrapped in try/catch (private mode, quota). */
import type { Answers } from '@/types'
import { uuid } from '@/lib/core/strings'

export interface CourseDraft {
  answers: Answers
  teachers: Record<string, Answers>
}

export interface FeedbackDraft {
  version: 1
  formKey: string
  submissionId: string
  student: Answers
  selectedCourseIds: string[]
  courses: Record<string, CourseDraft>
  overall: Answers
  /** Furthest step the student reached — used to offer "continue". */
  lastStep: string
  startedAt: string
  updatedAt: string
}

const PREFIX = 'ft-feedback-draft:'
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export function newDraft(formKey: string, preselected: string[] = []): FeedbackDraft {
  const now = new Date().toISOString()
  return {
    version: 1,
    formKey,
    submissionId: uuid(),
    student: {},
    selectedCourseIds: preselected,
    courses: {},
    overall: {},
    lastStep: '',
    startedAt: now,
    updatedAt: now,
  }
}

function isDraft(value: unknown): value is FeedbackDraft {
  const d = value as FeedbackDraft
  return (
    !!d &&
    d.version === 1 &&
    typeof d.submissionId === 'string' &&
    typeof d.student === 'object' &&
    Array.isArray(d.selectedCourseIds) &&
    typeof d.courses === 'object' &&
    typeof d.overall === 'object'
  )
}

export function loadDraft(formKey: string): FeedbackDraft | null {
  try {
    const raw = localStorage.getItem(PREFIX + formKey)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isDraft(parsed)) return null
    if (Date.now() - new Date(parsed.updatedAt).getTime() > MAX_AGE_MS) return null
    return parsed
  } catch {
    return null
  }
}

export function saveDraft(draft: FeedbackDraft): void {
  try {
    localStorage.setItem(PREFIX + draft.formKey, JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }))
  } catch {
    // Storage unavailable — autosave silently disabled.
  }
}

export function clearDraft(formKey: string): void {
  try {
    localStorage.removeItem(PREFIX + formKey)
  } catch {
    // ignore
  }
}

/** A draft is worth resuming only once the student entered something. */
export function draftHasProgress(draft: FeedbackDraft | null): boolean {
  if (!draft) return false
  return Object.values(draft.student).some((v) => v !== undefined && v !== '') || Object.keys(draft.courses).length > 0
}
