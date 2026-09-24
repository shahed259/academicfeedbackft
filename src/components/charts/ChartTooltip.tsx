import type { TooltipContentProps } from 'recharts'

type Payload = TooltipContentProps<number | string, string>['payload']

/** Recharts tooltip content: text in ink tokens, identity via a colored key. */
export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = (v) => String(v),
}: {
  active?: boolean
  payload?: Payload
  label?: string | number
  valueFormatter?: (v: number | string) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1 font-semibold text-foreground">{label}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-muted-foreground">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
          <span>{p.name}</span>
          <span className="ml-auto font-semibold text-foreground">
            {p.value === null || p.value === undefined ? '—' : valueFormatter(p.value as number | string)}
          </span>
        </p>
      ))}
    </div>
  )
}
