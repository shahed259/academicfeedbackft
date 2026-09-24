import { useId } from 'react'
import type { AnswerValue, FormQuestion } from '@/types'
import { TEXTAREA_MAX, TEXT_MAX } from '@/lib/core/constants'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ChoiceGroup } from './ChoiceGroup'
import { StarRating } from './StarRating'

interface QuestionFieldProps {
  question: FormQuestion
  value: AnswerValue | undefined
  onChange: (value: AnswerValue | undefined) => void
  error?: string
  /** Options override (e.g. batches for the batch question). */
  options?: Array<{ value: string; label: string }>
  className?: string
}

const inputMode = (q: FormQuestion): React.HTMLAttributes<HTMLInputElement>['inputMode'] =>
  q.validation === 'bd_mobile' || q.validation === 'phone_or_text' ? 'tel' : q.validation === 'email' ? 'email' : 'text'

const autoComplete = (q: FormQuestion): string | undefined => {
  if (q.key === 'student_name') return 'name'
  if (q.validation === 'bd_mobile') return 'tel'
  if (q.key === 'school_name') return 'organization'
  return 'off'
}

/** Renders one configurable question with label, help text and error state. */
export function QuestionField({ question: q, value, onChange, error, options, className }: QuestionFieldProps) {
  const id = useId()
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = [q.help_text ? helpId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined
  const choiceOptions = options ?? q.options.map((o) => ({ value: o, label: o }))
  const isGroup = q.type === 'rating' || q.type === 'single_select' || q.type === 'multi_select'
  const LabelTag = isGroup ? 'p' : 'label'

  return (
    <div className={cn('flex flex-col gap-2.5', className)} data-question={q.key} data-invalid={error ? 'true' : undefined}>
      <LabelTag {...(isGroup ? { id: `${id}-label` } : { htmlFor: id })} className="text-[15px] leading-snug font-semibold text-foreground">
        {q.label}
        {q.required ? (
          <span className="ml-1 text-destructive" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
        )}
      </LabelTag>
      {q.help_text && (
        <p id={helpId} className="-mt-1.5 text-sm text-muted-foreground">
          {q.help_text}
        </p>
      )}

      {q.type === 'rating' && (
        <StarRating
          value={typeof value === 'number' ? value : undefined}
          onChange={(n) => onChange(n)}
          label={q.label}
          invalid={!!error}
          describedBy={describedBy}
        />
      )}
      {(q.type === 'single_select' || q.type === 'multi_select') && (
        <ChoiceGroup
          options={choiceOptions}
          multiple={q.type === 'multi_select'}
          value={value as string | string[] | undefined}
          onChange={(v) => onChange(v)}
          label={q.label}
          invalid={!!error}
          describedBy={describedBy}
        />
      )}
      {q.type === 'text' && (
        <Input
          id={id}
          value={typeof value === 'string' ? value : value === undefined ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
          placeholder={q.placeholder}
          inputMode={inputMode(q)}
          autoComplete={autoComplete(q)}
          maxLength={TEXT_MAX}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          aria-required={q.required}
        />
      )}
      {q.type === 'textarea' && (
        <div className="relative">
          <Textarea
            id={id}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
            placeholder={q.placeholder}
            maxLength={TEXTAREA_MAX}
            rows={4}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            aria-required={q.required}
          />
          <span className="pointer-events-none absolute right-3 bottom-2 text-xs text-muted-foreground/80">
            {(typeof value === 'string' ? value.length : 0).toLocaleString()}/{TEXTAREA_MAX}
          </span>
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="animate-[ft-fade-in_160ms_ease-out] text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** Wraps conditional follow-up questions with a subtle CSS reveal (no animation library on the student path). */
export function Reveal({ show, children }: { show: boolean; children: React.ReactNode }) {
  if (!show) return null
  return <div className="animate-[ft-reveal_220ms_ease-out]">{children}</div>
}
