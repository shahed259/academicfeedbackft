import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import type { AnswerValue, Answers, PublicFormConfig } from '@/types'
import { clearDraft, loadDraft, newDraft, saveDraft, type FeedbackDraft } from '@/lib/draft'
import type { FlowContext, FlowMode } from '@/lib/flow'

type Action =
  | { type: 'student'; key: string; value: AnswerValue | undefined }
  | { type: 'toggleCourse'; courseId: string; selected: boolean }
  | { type: 'courseAnswer'; courseId: string; key: string; value: AnswerValue | undefined }
  | { type: 'teacherAnswer'; courseId: string; teacherId: string; key: string; value: AnswerValue | undefined }
  | { type: 'overall'; key: string; value: AnswerValue | undefined }
  | { type: 'step'; step: string }
  | { type: 'replace'; draft: FeedbackDraft }

function setKey(obj: Answers, key: string, value: AnswerValue | undefined): Answers {
  const next = { ...obj }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

function reducer(state: FeedbackDraft, action: Action): FeedbackDraft {
  switch (action.type) {
    case 'student':
      return { ...state, student: setKey(state.student, action.key, action.value) }
    case 'toggleCourse': {
      const ids = new Set(state.selectedCourseIds)
      if (action.selected) ids.add(action.courseId)
      else ids.delete(action.courseId)
      return { ...state, selectedCourseIds: [...ids] }
    }
    case 'courseAnswer': {
      const course = state.courses[action.courseId] ?? { answers: {}, teachers: {} }
      return {
        ...state,
        courses: { ...state.courses, [action.courseId]: { ...course, answers: setKey(course.answers, action.key, action.value) } },
      }
    }
    case 'teacherAnswer': {
      const course = state.courses[action.courseId] ?? { answers: {}, teachers: {} }
      const teacher = course.teachers[action.teacherId] ?? {}
      return {
        ...state,
        courses: {
          ...state.courses,
          [action.courseId]: { ...course, teachers: { ...course.teachers, [action.teacherId]: setKey(teacher, action.key, action.value) } },
        },
      }
    }
    case 'overall':
      return { ...state, overall: setKey(state.overall, action.key, action.value) }
    case 'step':
      return state.lastStep === action.step ? state : { ...state, lastStep: action.step }
    case 'replace':
      return action.draft
  }
}

interface FeedbackStore extends FlowContext {
  formKey: string
  setStudent: (key: string, value: AnswerValue | undefined) => void
  toggleCourse: (courseId: string, selected: boolean) => void
  setCourseAnswer: (courseId: string, key: string, value: AnswerValue | undefined) => void
  setTeacherAnswer: (courseId: string, teacherId: string, key: string, value: AnswerValue | undefined) => void
  setOverall: (key: string, value: AnswerValue | undefined) => void
  markStep: (step: string) => void
  /** Discards any saved draft and starts over. */
  restart: () => void
  /** Loads the saved draft (Continue). */
  resume: () => boolean
  /** Removes the saved draft after a successful submission. */
  finish: () => void
}

const Ctx = createContext<FeedbackStore | null>(null)

function preselect(mode: FlowMode): string[] {
  return mode.kind === 'direct' ? [mode.course.course_id] : []
}

export function FeedbackProvider({
  config,
  mode,
  restoreOnMount,
  children,
}: {
  config: PublicFormConfig
  mode: FlowMode
  /** When the page is reloaded mid-flow, continue from the saved draft. */
  restoreOnMount: boolean
  children: ReactNode
}) {
  const formKey = mode.kind === 'direct' ? `course:${mode.course.slug}` : 'master'
  const autosave = config.settings.form.autosaveEnabled
  const [draft, dispatch] = useReducer(reducer, undefined, () => {
    const saved = restoreOnMount && autosave ? loadDraft(formKey) : null
    return saved ?? newDraft(formKey, preselect(mode))
  })

  const finished = useRef(false)

  useEffect(() => {
    if (!autosave || !draft.lastStep) return
    const t = window.setTimeout(() => {
      if (!finished.current) saveDraft(draft)
    }, 250)
    return () => window.clearTimeout(t)
  }, [draft, autosave])

  const restart = useCallback(() => {
    finished.current = false
    clearDraft(formKey)
    dispatch({ type: 'replace', draft: newDraft(formKey, preselect(mode)) })
  }, [formKey, mode])

  const resume = useCallback(() => {
    const saved = loadDraft(formKey)
    finished.current = false
    if (saved) dispatch({ type: 'replace', draft: saved })
    return Boolean(saved)
  }, [formKey])

  const finish = useCallback(() => {
    // Keep the in-memory draft until the flow unmounts (we navigate away right after),
    // but never write it back to storage again.
    finished.current = true
    clearDraft(formKey)
  }, [formKey])

  const value = useMemo<FeedbackStore>(
    () => ({
      config,
      mode,
      draft,
      formKey,
      setStudent: (key, v) => dispatch({ type: 'student', key, value: v }),
      toggleCourse: (courseId, selected) => dispatch({ type: 'toggleCourse', courseId, selected }),
      setCourseAnswer: (courseId, key, v) => dispatch({ type: 'courseAnswer', courseId, key, value: v }),
      setTeacherAnswer: (courseId, teacherId, key, v) => dispatch({ type: 'teacherAnswer', courseId, teacherId, key, value: v }),
      setOverall: (key, v) => dispatch({ type: 'overall', key, value: v }),
      markStep: (step) => dispatch({ type: 'step', step }),
      restart,
      resume,
      finish,
    }),
    [config, mode, draft, formKey, restart, resume, finish],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useFeedback(): FeedbackStore {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider')
  return ctx
}
