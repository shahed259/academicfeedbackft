import type { ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const ALL = 'all'

export function SelectFilter({
  id,
  label,
  value,
  onChange,
  options,
  allLabel,
  className = 'w-full sm:w-48',
}: {
  id: string
  label: string
  value: string | undefined
  onChange: (value: string | undefined) => void
  options: Array<{ value: string; label: string }>
  /** When set, an "all" option is offered and maps to undefined. */
  allLabel?: string
  className?: string
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value ?? (allLabel ? ALL : undefined)} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
        <SelectTrigger id={id} className="h-10">
          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function DateRangeFilter({
  from,
  to,
  onChange,
}: {
  from: string | undefined
  to: string | undefined
  onChange: (range: { from?: string; to?: string }) => void
}) {
  return (
    <>
      <div className="flex w-full flex-col gap-1.5 sm:w-40">
        <Label htmlFor="from" className="text-xs text-muted-foreground">
          From
        </Label>
        <Input id="from" type="date" className="h-10" value={from ?? ''} max={to} onChange={(e) => onChange({ from: e.target.value || undefined, to })} />
      </div>
      <div className="flex w-full flex-col gap-1.5 sm:w-40">
        <Label htmlFor="to" className="text-xs text-muted-foreground">
          To
        </Label>
        <Input id="to" type="date" className="h-10" value={to ?? ''} min={from} onChange={(e) => onChange({ from, to: e.target.value || undefined })} />
      </div>
    </>
  )
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-5 flex flex-col flex-wrap gap-3 rounded-xl border bg-card p-4 shadow-soft sm:flex-row sm:items-end">{children}</div>
}
