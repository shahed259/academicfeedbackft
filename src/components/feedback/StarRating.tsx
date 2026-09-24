import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Star } from 'lucide-react'
import { RATING_LABELS_BN } from '@/lib/core/constants'
import { cn } from '@/lib/utils'

interface StarRatingProps {
  value: number | undefined
  onChange: (value: number) => void
  label: string
  invalid?: boolean
  describedBy?: string
}

/**
 * Accessible 1–5 star rating.
 * - radiogroup semantics, roving tabindex, arrow keys / Home / End / 1–5
 * - 48px touch targets with no gaps (no precision tapping needed)
 * - hover preview on desktop, selected score shown as text
 */
export function StarRating({ value, onChange, label, invalid, describedBy }: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null)
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const labelId = useId()
  const shown = hover ?? value ?? 0

  const select = (n: number) => {
    onChange(n)
    refs.current[n - 1]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, n: number) => {
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(5, n + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, n - 1)
    else if (e.key === 'Home') next = 1
    else if (e.key === 'End') next = 5
    else if (/^[1-5]$/.test(e.key)) next = Number(e.key)
    if (next !== null) {
      e.preventDefault()
      select(next)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className={cn('flex w-full max-w-sm items-center rounded-xl', invalid && 'ring-2 ring-destructive/30')}
        onMouseLeave={() => setHover(null)}
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const active = n <= shown
          const checked = value === n
          return (
            <button
              key={n}
              ref={(el) => {
                refs.current[n - 1] = el
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${n} / 5 — ${RATING_LABELS_BN[n - 1]}`}
              tabIndex={checked || (!value && n === 1) ? 0 : -1}
              onClick={() => select(n)}
              onKeyDown={(e) => onKeyDown(e, n)}
              onMouseEnter={() => setHover(n)}
              className="group flex h-12 flex-1 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <Star
                aria-hidden="true"
                className={cn(
                  'size-9 transition-transform duration-150 group-active:scale-90 sm:size-8',
                  active ? 'fill-star text-star' : 'fill-transparent text-slate-300',
                  hover === n && 'scale-110',
                )}
                strokeWidth={1.6}
              />
            </button>
          )
        })}
      </div>
      <p className="min-h-5 pl-1 text-sm text-muted-foreground" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-foreground">{shown}/5</span> · {RATING_LABELS_BN[shown - 1]}
          </>
        ) : (
          <span>তারা চেপে rating দাও</span>
        )}
      </p>
    </div>
  )
}
