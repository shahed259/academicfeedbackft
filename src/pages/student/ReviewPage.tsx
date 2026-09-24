import { Pencil, Star } from 'lucide-react'
import type { StepId } from '@/lib/flow'
import { batchIdOf, courseQuestions, scoped, selectedCourses, teachersForCourse } from '@/lib/flow'
import { averageRating, formatAnswer, visibleQuestions } from '@/lib/core/questions'
import { CORE_KEYS } from '@/lib/core/constants'
import { formatRating } from '@/lib/core/stats'
import { TeacherAvatar } from '@/components/feedback/TeacherAvatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useFeedback } from '@/store/feedbackStore'

function RatingPill({ value }: { value: number | null }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-orange-soft px-2.5 py-0.5 text-sm font-semibold text-brand-orange">
      <Star className="size-3.5 fill-current" aria-hidden="true" />
      {formatRating(value, 1)}
    </span>
  )
}

function Section({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${title}`}>
          <Pencil /> Edit
        </Button>
      </div>
      {children}
    </section>
  )
}

export function ReviewPage({ onEdit }: { onEdit: (step: StepId) => void }) {
  const store = useFeedback()
  const { config, draft, mode } = store
  const batchId = batchIdOf(draft)
  const infoQs = visibleQuestions(scoped(config, 'student_info'), draft.student)
  const { ratings: courseQs } = courseQuestions(config)
  const teacherQs = scoped(config, 'teacher')
  const overallQs = scoped(config, 'overall')
  const courses = selectedCourses(store)
  const programRating = draft.overall[CORE_KEYS.programOverall]

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        জমা দেওয়ার আগে একবার দেখে নাও। কোনো কিছু বদলাতে চাইলে <strong>Edit</strong> চাপো। (Averages হলো তোমার দেওয়া rating-গুলোর সাধারণ গড়।)
      </p>

      <Section title="তোমার তথ্য" onEdit={() => onEdit('info')}>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          {infoQs.map((q) => {
            const raw = draft.student[q.key]
            const display = q.key === CORE_KEYS.batch ? config.batches.find((b) => b.batch_id === raw)?.batch_name : formatAnswer(raw)
            return (
              <div key={q.key} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{q.label}</dt>
                <dd className="font-medium break-words">{display ?? '—'}</dd>
              </div>
            )
          })}
        </dl>
      </Section>

      <Section title={`নির্বাচিত Course (${courses.length})`} onEdit={() => onEdit(mode.kind === 'master' || mode.course.allow_other_courses ? 'courses' : `course:${courses[0]?.course_id}`)}>
        <div className="flex flex-col gap-4">
          {courses.map((course, i) => {
            const d = draft.courses[course.course_id]
            const teachers = teachersForCourse(config, course.course_id, batchId)
            return (
              <div key={course.course_id}>
                {i > 0 && <Separator className="mb-4" />}
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{course.course_name}</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Course গড়</span>
                    <RatingPill value={averageRating(courseQs, d?.answers)} />
                  </div>
                </div>
                {teachers.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-2">
                    {teachers.map((t) => (
                      <li key={t.teacher_id} className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-2">
                        <TeacherAvatar name={t.name} photoUrl={t.photo_url} className="size-8 text-xs" />
                        <span className="flex-1 text-sm font-medium">{t.name}</span>
                        <RatingPill value={averageRating(teacherQs, d?.teachers[t.teacher_id])} />
                      </li>
                    ))}
                  </ul>
                )}
                <Button variant="link" size="sm" className="mt-1 h-auto px-0" onClick={() => onEdit(`course:${course.course_id}`)}>
                  {course.course_name} Edit করো
                </Button>
              </div>
            )
          })}
        </div>
      </Section>

      <Section title="সামগ্রিক মতামত" onEdit={() => onEdit('overall')}>
        <div className="flex flex-col gap-2 text-sm">
          {overallQs
            .filter((q) => q.key !== CORE_KEYS.programOverall)
            .map((q) => (
              <div key={q.key}>
                <p className="text-xs text-muted-foreground">{q.label}</p>
                <p className="font-medium whitespace-pre-line">{formatAnswer(draft.overall[q.key])}</p>
              </div>
            ))}
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Overall Program Rating</span>
            <RatingPill value={typeof programRating === 'number' ? programRating : null} />
          </div>
        </div>
      </Section>
    </div>
  )
}
