import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { AlertCircle, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import { FlowShell } from '@/components/feedback/FlowShell'
import { ClosedScreen, ErrorScreen, LoadingScreen } from '@/components/feedback/StatusScreens'
import { Button } from '@/components/ui/button'
import { useFormConfig } from '@/hooks/useFormConfig'
import { useStepNavigation } from '@/hooks/useStepNavigation'
import { ApiError, errorMessage } from '@/lib/api'
import { CORE_KEYS } from '@/lib/core/constants'
import {
  buildPayload,
  buildSteps,
  firstIncompleteIndex,
  selectedCourses,
  stepTitle,
  validateStep,
  type FlowMode,
  type StepId,
} from '@/lib/flow'
import { feedbackApi } from '@/services/feedbackApi'
import { FeedbackProvider, useFeedback } from '@/store/feedbackStore'
import { CourseFeedbackPage } from './CourseFeedbackPage'
import { CourseSelectionPage } from './CourseSelectionPage'
import { OverallFeedbackPage } from './OverallFeedbackPage'
import { ReviewPage } from './ReviewPage'
import { StudentInfoPage } from './StudentInfoPage'
import { WelcomePage } from './WelcomePage'

/** Entry for "/", "/feedback" (master form) and "/f/:slug" (direct course form). */
export default function FeedbackFlowPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const { data: config, isLoading, error, refetch } = useFormConfig()

  if (isLoading) return <LoadingScreen />
  if (error || !config) return <ErrorScreen message={errorMessage(error, 'Please try again.')} onRetry={() => refetch()} />
  if (!config.settings.form.feedbackOpen) return <ClosedScreen message={config.settings.form.closedMessage} />

  let mode: FlowMode = { kind: 'master' }
  if (slug) {
    const course = config.courses.find((c) => c.slug === slug)
    if (!course) return <ClosedScreen message="এই Feedback লিংকটি সঠিক নয় বা Course-টি আর চালু নেই।" />
    if (!config.settings.form.directFormsEnabled || !course.form_enabled) {
      return <ClosedScreen message={`${course.course_name} Course-এর Feedback ফর্মটি এখন বন্ধ আছে।`} />
    }
    mode = { kind: 'direct', course }
  }

  return (
    <FeedbackProvider key={slug ?? 'master'} config={config} mode={mode} restoreOnMount={params.has('step')}>
      <FlowRouter />
    </FeedbackProvider>
  )
}

function focusFirstError() {
  window.requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>('[data-invalid="true"]')
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.querySelector<HTMLElement>('input, textarea, [role="radio"], [role="checkbox"], button')?.focus({ preventScroll: true })
  })
}

function FlowRouter() {
  const store = useFeedback()
  const { config, draft, mode, finish } = store
  const navigate = useNavigate()
  const { current, go, back } = useStepNavigation()
  const [showErrorsFor, setShowErrorsFor] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<ApiError | null>(null)
  const steps = buildSteps(store)

  useEffect(() => {
    document.title = `${config.settings.general.formTitle} — ${config.settings.general.siteTitle}`
  }, [config.settings.general])

  const submit = useMutation({
    mutationFn: () => feedbackApi.submit(buildPayload(store)),
    onSuccess: (result) => {
      const name = String(draft.student[CORE_KEYS.studentName] ?? '').split(' ')[0]
      finish()
      navigate(mode.kind === 'direct' ? `/f/${mode.course.slug}/thank-you` : '/thank-you', {
        replace: true,
        state: { name, submissionId: result.submission_id },
      })
    },
    onError: (error) => {
      const apiError = error instanceof ApiError ? error : new ApiError(0, { code: 'UNKNOWN', message: errorMessage(error) })
      const details = apiError.details as { step?: string; course_id?: string } | undefined
      if (apiError.code === 'VALIDATION' && details?.step) {
        const target = (details.step === 'course' && details.course_id ? `course:${details.course_id}` : details.step) as StepId
        toast.error(apiError.message)
        if (steps.includes(target)) {
          setShowErrorsFor(target)
          go(target)
          focusFirstError()
          return
        }
      }
      setSubmitError(apiError)
      window.requestAnimationFrame(() => document.getElementById('submit-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    },
  })

  if (!current) {
    return (
      <WelcomePage
        onStart={() => go('info')}
        onResume={(last) => go((last || 'info') as StepId)}
      />
    )
  }

  // Guard: unknown steps or skipping ahead → furthest reachable step.
  const maxIndex = firstIncompleteIndex(steps, store)
  const index = steps.indexOf(current)
  if (index === -1 || index > maxIndex) return <Navigate to={`?step=${steps[Math.min(maxIndex, steps.length - 1)]}`} replace />

  const validation = validateStep(current, store)
  const errors = showErrorsFor === current ? validation.errors : {}
  const isLast = index === steps.length - 1

  const onNext = () => {
    const v = validateStep(current, store)
    if (!v.ok) {
      setShowErrorsFor(current)
      toast.error(v.message ?? 'কিছু প্রশ্নের উত্তর বাকি আছে', { id: 'step-invalid' })
      focusFirstError()
      return
    }
    setShowErrorsFor(null)
    if (isLast) {
      setSubmitError(null)
      submit.mutate()
    } else {
      go(steps[index + 1])
    }
  }

  const courses = selectedCourses(store)
  const courseIdx = current.startsWith('course:') ? courses.findIndex((c) => `course:${c.course_id}` === current) : -1
  const subtitle =
    courseIdx >= 0
      ? `Course ${courseIdx + 1} / ${courses.length} · সব প্রশ্নে 1–5 তারা দাও`
      : current === 'info'
        ? 'সব তথ্য সঠিকভাবে দাও'
        : current === 'review'
          ? 'সব ঠিক থাকলে Submit করো'
          : undefined

  return (
    <FlowShell
      stepIndex={index}
      stepCount={steps.length}
      title={stepTitle(current, store)}
      subtitle={subtitle}
      siteTitle={config.settings.general.siteTitle}
      onBack={() => back(index > 0 ? steps[index - 1] : null)}
      onNext={onNext}
      nextLabel={isLast ? 'Submit Feedback' : 'পরবর্তী ধাপ'}
      busy={submit.isPending}
    >
      {current === 'info' && <StudentInfoPage errors={errors} />}
      {current === 'courses' && <CourseSelectionPage message={showErrorsFor === current ? validation.message : undefined} />}
      {current.startsWith('course:') && <CourseFeedbackPage key={current} courseId={current.slice(7)} errors={errors} />}
      {current === 'overall' && <OverallFeedbackPage errors={errors} />}
      {current === 'review' && <ReviewPage onEdit={(step) => go(step)} />}

      {submitError && (
        <div id="submit-error" role="alert" className="mt-5 flex gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold text-destructive">
              {submitError.code === 'DUPLICATE'
                ? 'Feedback আগেই জমা হয়েছে'
                : submitError.code === 'FORM_CLOSED'
                  ? 'ফর্মটি বন্ধ আছে'
                  : 'Failed to save response'}
            </p>
            <p className="mt-1 text-sm text-foreground/80">{submitError.message}</p>
            {submitError.code !== 'DUPLICATE' && submitError.code !== 'FORM_CLOSED' && (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => submit.mutate()} disabled={submit.isPending}>
                <RefreshCw /> আবার চেষ্টা করো
              </Button>
            )}
          </div>
        </div>
      )}
      {isLast && !submitError && (
        <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
          <Send className="size-3.5" aria-hidden="true" /> Submit করার পর আর পরিবর্তন করা যাবে না।
        </p>
      )}
    </FlowShell>
  )
}
