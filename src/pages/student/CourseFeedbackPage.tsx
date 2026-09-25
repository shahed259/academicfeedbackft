import { GraduationCap, MessageSquareText } from 'lucide-react'
import { QuestionList } from '@/components/feedback/QuestionList'
import { QuestionField } from '@/components/feedback/QuestionField'
import { TeacherAvatar } from '@/components/feedback/TeacherAvatar'
import { Badge } from '@/components/ui/badge'
import { batchIdOf, courseQuestions, scoped, teachersForCourse } from '@/lib/flow'
import { useFeedback } from '@/store/feedbackStore'

export function CourseFeedbackPage({ courseId, errors }: { courseId: string; errors: Record<string, string> }) {
  const { config, draft, setCourseAnswer, setTeacherAnswer } = useFeedback()
  const course = config.courses.find((c) => c.course_id === courseId)
  const { ratings, comment } = courseQuestions(config)
  const teacherQs = scoped(config, 'teacher')
  const teachers = teachersForCourse(config, courseId, batchIdOf(draft))
  const courseDraft = draft.courses[courseId]
  if (!course) return null

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="course-section" className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            Course Feedback
          </Badge>
          <h2 id="course-section" className="sr-only">
            {course.course_name} — Course Feedback
          </h2>
        </div>
        <QuestionList
          questions={ratings}
          answers={courseDraft?.answers}
          onChange={(key, v) => setCourseAnswer(courseId, key, v)}
          errors={errors}
          errorPrefix="course"
        />
      </section>

      {teachers.length > 0 && teacherQs.length > 0 && (
        <section aria-labelledby="teacher-section" className="flex flex-col gap-4">
          <div className="flex items-center gap-2 px-1">
            <GraduationCap className="size-5 text-primary" aria-hidden="true" />
            <h2 id="teacher-section" className="text-lg font-bold">
              Teacher Feedback
            </h2>
            <span className="text-sm text-muted-foreground">({teachers.length} জন)</span>
          </div>
          {teachers.map((t) => (
            <article
              key={t.teacher_id}
              aria-label={`${t.name} — ${course.course_name}`}
              className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
            >
             <header className="flex flex-col items-center justify-center gap-3 text-center">
  <TeacherAvatar
    name={t.name}
    photoUrl={t.photo_url}
    className="!size-20 md:!size-24"
  />

  <div className="text-center">
    <p className="text-base leading-tight font-bold">{t.name}</p>
    <p className="mt-1 text-sm text-muted-foreground">
      {course.course_name}
    </p>
  </div>
</header>
              <QuestionList 
                questions={teacherQs} 
                answers={courseDraft?.teachers[t.teacher_id]} 
                onChange={(key, v) => setTeacherAnswer(courseId, t.teacher_id, key, v)} 
                errors={errors} 
                errorPrefix={`teacher.${t.teacher_id}`} 
              /> 
            </article> 
          ))} 
        </section> 
      )}

      {comment && (
        <section className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
          <div className="mb-3 flex items-center gap-2 text-primary">
            <MessageSquareText className="size-5" aria-hidden="true" />
            <span className="text-sm font-semibold">মতামত</span>
          </div>
          <QuestionField
            question={comment}
            value={courseDraft?.answers[comment.key]}
            onChange={(v) => setCourseAnswer(courseId, comment.key, v)}
            error={errors[`course.${comment.key}`]}
          />
        </section>
      )}
    </div>
  )
}
