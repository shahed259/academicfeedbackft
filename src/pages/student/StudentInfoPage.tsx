import { QuestionList } from '@/components/feedback/QuestionList'
import { CORE_KEYS } from '@/lib/core/constants'
import { scoped } from '@/lib/flow'
import { useFeedback } from '@/store/feedbackStore'

export function StudentInfoPage({ errors }: { errors: Record<string, string> }) {
  const { config, draft, setStudent } = useFeedback()
  const batchOptions = config.batches.map((b) => ({ value: b.batch_id, label: b.batch_name }))
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
      <QuestionList
        questions={scoped(config, 'student_info')}
        answers={draft.student}
        onChange={setStudent}
        errors={errors}
        optionsFor={(q) => (q.key === CORE_KEYS.batch ? batchOptions : undefined)}
      />
      <p className="mt-6 text-xs text-muted-foreground">
        এই তথ্যগুলো শুধু তোমার Feedback যাচাই ও একাধিকবার জমা হওয়া আটকাতে ব্যবহার করা হবে।
      </p>
    </div>
  )
}
