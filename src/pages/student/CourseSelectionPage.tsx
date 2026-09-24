import { BookOpen, Check } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { batchIdOf, coursesForBatch, selectedCourses, teachersForCourse } from '@/lib/flow'
import { cn } from '@/lib/utils'
import { useFeedback } from '@/store/feedbackStore'

export function CourseSelectionPage({ message }: { message?: string }) {
  const store = useFeedback()
  const { config, draft, mode, toggleCourse } = store
  const batchId = batchIdOf(draft)
  const courses = coursesForBatch(config, batchId)
  const selected = new Set(selectedCourses(store).map((c) => c.course_id))
  const lockedId = mode.kind === 'direct' ? mode.course.course_id : null

  if (!courses.length) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center text-muted-foreground shadow-soft">
        তোমার Batch-এর জন্য এখন কোনো Course চালু নেই।
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">যে Course-গুলো তুমি করেছ সেগুলো বেছে নাও — একাধিক বেছে নেওয়া যাবে। শুধু বেছে নেওয়া Course-এর প্রশ্নই আসবে।</p>
      {message && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          {message}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {courses.map((course) => {
          const isOn = selected.has(course.course_id)
          const locked = course.course_id === lockedId
          const teachers = teachersForCourse(config, course.course_id, batchId)
          const id = `course-${course.course_id}`
          return (
            <li key={course.course_id}>
              <label
                htmlFor={id}
                className={cn(
                  'flex h-full cursor-pointer items-start gap-3 rounded-2xl border-2 bg-card p-4 shadow-soft transition-colors',
                  isOn ? 'border-primary bg-accent/60' : 'border-transparent hover:border-primary/30',
                  locked && 'cursor-default',
                )}
              >
                <span
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl',
                    isOn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary',
                  )}
                  aria-hidden="true"
                >
                  {isOn ? <Check className="size-5" strokeWidth={3} /> : <BookOpen className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug font-semibold">{course.course_name}</span>
                  {teachers.length > 0 && (
                    <span className="mt-0.5 block text-sm text-muted-foreground">{teachers.map((t) => t.name).join(', ')}</span>
                  )}
                  {locked && <span className="mt-1 block text-xs font-medium text-primary">এই ফর্মের Course</span>}
                </span>
                <Checkbox
                  id={id}
                  checked={isOn}
                  disabled={locked}
                  onCheckedChange={(v) => toggleCourse(course.course_id, v === true)}
                  className="mt-1 size-6"
                  aria-label={course.course_name}
                />
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
