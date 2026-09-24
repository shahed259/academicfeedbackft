import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ChoiceGroupProps {
  options: Array<{ value: string; label: string }>
  multiple?: boolean
  value: string | string[] | undefined
  onChange: (value: string | string[] | undefined) => void
  label: string
  invalid?: boolean
  describedBy?: string
}

/** Large, touch-friendly pill options for single (radio) or multiple (checkbox) choice. */
export function ChoiceGroup({ options, multiple, value, onChange, label, invalid, describedBy }: ChoiceGroupProps) {
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : [])

  const toggle = (v: string) => {
    if (!multiple) {
      onChange(v)
      return
    }
    const next = new Set(selected)
    if (next.has(v)) next.delete(v)
    else next.add(v)
    const ordered = options.map((o) => o.value).filter((o) => next.has(o))
    onChange(ordered.length ? ordered : undefined)
  }

  return (
    <div
      role={multiple ? 'group' : 'radiogroup'}
      aria-label={label}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className="flex flex-wrap gap-2"
    >
      {options.map((o) => {
        const isOn = selected.has(o.value)
        return (
          <button
            key={o.value}
            type="button"
            role={multiple ? 'checkbox' : 'radio'}
            aria-checked={isOn}
            onClick={() => toggle(o.value)}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35',
              isOn
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-input bg-card text-foreground hover:border-primary/50 hover:bg-accent',
              invalid && !isOn && 'border-destructive/50',
            )}
          >
            {multiple && (
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-4 items-center justify-center rounded-[5px] border',
                  isOn ? 'border-white/70 bg-white/20' : 'border-input',
                )}
              >
                {isOn && <Check className="size-3" strokeWidth={3} />}
              </span>
            )}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
