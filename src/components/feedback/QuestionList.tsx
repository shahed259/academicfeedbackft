import type { AnswerValue, Answers, FormQuestion } from '@/types'
import { visibleQuestions } from '@/lib/core/questions'
import { QuestionField, Reveal } from './QuestionField'

interface QuestionListProps {
  questions: FormQuestion[]
  answers: Answers | undefined
  onChange: (key: string, value: AnswerValue | undefined) => void
  errors: Record<string, string>
  /** Prefix used in the errors map (e.g. "teacher.fahad"). */
  errorPrefix?: string
  optionsFor?: (q: FormQuestion) => Array<{ value: string; label: string }> | undefined
}

/** Renders a scope's questions; conditional follow-ups appear only when their condition matches. */
export function QuestionList({ questions, answers, onChange, errors, errorPrefix, optionsFor }: QuestionListProps) {
  const visible = new Set(visibleQuestions(questions, answers ?? {}).map((q) => q.key))
  return (
    <div className="flex flex-col gap-7">
      {questions.map((q) => {
        const field = (
          <QuestionField
            key={q.question_id}
            question={q}
            value={answers?.[q.key]}
            onChange={(v) => onChange(q.key, v)}
            error={errors[errorPrefix ? `${errorPrefix}.${q.key}` : q.key]}
            options={optionsFor?.(q)}
          />
        )
        if (q.condition) {
          return (
            <Reveal key={q.question_id} show={visible.has(q.key)}>
              <div className="rounded-xl border border-brand-orange/25 bg-brand-orange-soft/60 p-4">{field}</div>
            </Reveal>
          )
        }
        return visible.has(q.key) ? field : null
      })}
    </div>
  )
}
