import { QuestionList } from '@/components/feedback/QuestionList'
import { scoped } from '@/lib/flow'
import { useFeedback } from '@/store/feedbackStore'

export function OverallFeedbackPage({ errors }: { errors: Record<string, string> }) {
  const { config, draft, setOverall } = useFeedback()
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6">
      <QuestionList questions={scoped(config, 'overall')} answers={draft.overall} onChange={setOverall} errors={errors} />
    </div>
  )
}
