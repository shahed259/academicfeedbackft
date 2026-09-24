import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import type { FormQuestion } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { ErrorState, LoadingBlock, PageHeader, RatingValue } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { CORE_KEYS } from '@/lib/core/constants'
import { formatDateTime } from '@/lib/core/dates'
import { formatAnswer } from '@/lib/core/questions'
import { adminApi } from '@/services/adminApi'

function AnswerList({ questions, answers }: { questions: FormQuestion[]; answers: Record<string, unknown> }) {
  const shown = questions.filter((q) => answers[q.key] !== undefined)
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {shown.map((q) => (
        <div key={q.key} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{q.label}</dt>
          <dd className="font-medium break-words whitespace-pre-line">
            {q.type === 'rating' ? <RatingValue value={answers[q.key] as number} /> : formatAnswer(answers[q.key] as string | string[])}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export default function StudentDetailPage() {
  const { uuid = '' } = useParams()
  const config = useAdminConfig()
  const detail = useQuery({ queryKey: ['admin', 'student', uuid], queryFn: () => adminApi.student(uuid) })
  const [confirmReset, setConfirmReset] = useState(false)
  const reset = useAdminMutation(() => adminApi.resetStudent(uuid), {
    success: (r) => (r.reset ? `Resubmission allowed (${r.reset} submission${r.reset === 1 ? '' : 's'} marked as reset)` : 'Nothing to reset'),
  })

  if (detail.isLoading || config.isLoading) return <LoadingBlock rows={6} />
  if (detail.error || !detail.data) return <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
  const { student, submissions, course_responses, teacher_responses, comments, overall } = detail.data
  const qs = (scope: FormQuestion['scope']) => (config.data?.questions ?? []).filter((q) => q.scope === scope).sort((a, b) => a.order - b.order)
  const batchName = config.data?.batches.find((b) => b.batch_id === student.batch_id)?.batch_name ?? student.batch_name
  const canReset = config.data?.settings.form.allowAdminReset && submissions.some((s) => s.status === 'submitted')

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/admin/students">
          <ArrowLeft /> Students
        </Link>
      </Button>
      <PageHeader
        title={student.name}
        description={`${batchName} · first submitted ${formatDateTime(student.first_submission_at)}`}
        actions={
          <Button variant="outline" disabled={!canReset || reset.isPending} onClick={() => setConfirmReset(true)}>
            <RotateCcw /> Allow resubmission
          </Button>
        }
      />
      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Student info</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              {[
                ['Batch', batchName],
                ['School', student.school_name],
                ['Mobile', student.mobile_number],
                ['Facebook', student.facebook_id],
                ['Website login number', student.website_login_number],
                ['Latest submission', formatDateTime(student.latest_submission_at)],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="font-medium break-words">{v || '—'}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submission history</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {submissions.map((s) => (
              <div key={s.submission_id} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
                <span className="font-mono text-xs">{s.submission_id.slice(0, 8)}</span>
                <span>{formatDateTime(s.submitted_at)}</span>
                <Badge variant={s.status === 'submitted' ? 'success' : s.status === 'reset' ? 'warning' : 'muted'}>{s.status}</Badge>
                <Badge variant="outline">{s.source_form === 'direct' ? `direct: ${s.direct_course_id}` : 'master form'}</Badge>
                <span className="text-muted-foreground">
                  {s.selected_course_ids.map((id) => config.data?.courses.find((c) => c.course_id === id)?.course_name ?? id).join(', ')}
                </span>
                {s.admin_notes_optional && <span className="w-full text-xs text-muted-foreground">Note: {s.admin_notes_optional}</span>}
              </div>
            ))}
          </CardContent>
        </Card>

        {course_responses
          .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
          .map((cr) => {
            const teachers = teacher_responses.filter((t) => t.submission_id === cr.submission_id && t.course_id === cr.course_id)
            const comment = comments.find((c) => c.submission_id === cr.submission_id && c.course_id === cr.course_id)
            return (
              <Card key={`${cr.submission_id}-${cr.course_id}`}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    {cr.course_name}
                    <RatingValue value={cr.answers[CORE_KEYS.courseOverall] as number | undefined} />
                    <span className="text-xs font-normal text-muted-foreground">{formatDateTime(cr.submitted_at)}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <AnswerList questions={qs('course')} answers={cr.answers} />
                  {teachers.map((t) => (
                    <div key={t.teacher_id} className="rounded-lg border p-3">
                      <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                        {t.teacher_name} <RatingValue value={t.answers[CORE_KEYS.teacherOverall] as number | undefined} />
                      </p>
                      <AnswerList questions={qs('teacher')} answers={t.answers} />
                    </div>
                  ))}
                  {comment && <p className="rounded-lg bg-accent/60 p-3 text-sm whitespace-pre-line">💬 {comment.comment}</p>}
                </CardContent>
              </Card>
            )
          })}

        {overall.map((o) => (
          <Card key={o.submission_id}>
            <CardHeader>
              <CardTitle className="text-base">Overall feedback · {formatDateTime(o.submitted_at)}</CardTitle>
            </CardHeader>
            <CardContent>
              <AnswerList questions={qs('overall')} answers={o.answers} />
            </CardContent>
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Allow this student to submit again?"
        description="Their existing submissions are marked as “reset”. They stay in Google Sheets; when the student submits again, only the newest response per course is counted in reports."
        confirmLabel="Allow resubmission"
        onConfirm={() => reset.mutate(undefined)}
      />
    </div>
  )
}
