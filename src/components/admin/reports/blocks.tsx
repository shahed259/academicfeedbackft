import type { ReactNode } from 'react'
import { MessageSquareQuote } from 'lucide-react'
import type { GroupBreakdown, OptionDistribution, RatingMetric, ReportComment, TrendPoint } from '@/types'
import { DistributionBars } from '@/components/charts/DistributionBars'
import { TrendChart } from '@/components/charts/TrendChart'
import { SERIES } from '@/components/charts/theme'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime } from '@/lib/core/dates'
import { formatRating } from '@/lib/core/stats'
import { RatingValue } from '../common'

/** A titled report section. `data-pdf-block` marks it as an unbreakable unit for PDF export. */
export function ReportSection({ title, description, children, className = '' }: { title: string; description?: string; children: ReactNode; className?: string }) {
  return (
    <section data-pdf-block className={`rounded-xl border bg-card p-4 shadow-soft sm:p-5 ${className}`}>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function MetricGrid({ total, totalLabel = 'Total responses', metrics, overallKey }: { total: number; totalLabel?: string; metrics: RatingMetric[]; overallKey?: string }) {
  return (
    <div data-pdf-block className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <div className="rounded-xl border bg-card p-4 shadow-soft">
        <p className="text-xs font-medium text-muted-foreground">{totalLabel}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{total}</p>
      </div>
      {metrics.map((m) => (
        <div key={m.key} className={`rounded-xl border p-4 shadow-soft ${m.key === overallKey ? 'border-brand-orange/40 bg-brand-orange-soft/50' : 'bg-card'}`}>
          <p className="line-clamp-2 min-h-8 text-xs font-medium text-muted-foreground" title={m.label}>
            {m.label}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatRating(m.average)}</p>
          <p className="text-xs text-muted-foreground">{m.count} ratings</p>
        </div>
      ))}
    </div>
  )
}

export function RatingDistributionChart({ metric }: { metric: RatingMetric }) {
  return (
    <DistributionBars
      data={metric.distribution.map((count, i) => ({ name: `${i + 1}★`, count }))}
      label="Ratings"
      color={SERIES[1]}
    />
  )
}

export function OptionDistributionBlock({ dist }: { dist: OptionDistribution }) {
  return (
    <ReportSection title={dist.label} description={`${dist.total} respondents${dist.type === 'multi_select' ? ' · multiple choices allowed' : ''}`}>
      {dist.total === 0 ? (
        <p className="text-sm text-muted-foreground">No answers yet.</p>
      ) : (
        <DistributionBars data={dist.options.map((o) => ({ name: o.option, count: o.count, percent: o.percent }))} layout="vertical" />
      )}
    </ReportSection>
  )
}

export function TrendBlock({ trend, title = 'Trend over time' }: { trend: TrendPoint[]; title?: string }) {
  if (!trend.length) return null
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ReportSection title={`${title} — responses`}>
        <TrendChart data={trend} height={200} />
      </ReportSection>
      <ReportSection title={`${title} — average overall rating`}>
        <TrendChart data={trend} height={200} metric="average" />
      </ReportSection>
    </div>
  )
}

export function BreakdownTable({
  groups,
  columns,
  nameLabel,
}: {
  groups: GroupBreakdown[]
  columns: Array<{ key: string; label: string }>
  nameLabel: string
}) {
  if (!groups.length) return <p className="text-sm text-muted-foreground">No data for this selection.</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{nameLabel}</TableHead>
          <TableHead className="text-right">Responses</TableHead>
          {columns.map((c) => (
            <TableHead key={c.key} className="max-w-40 text-right whitespace-normal normal-case" title={c.label}>
              {c.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => (
          <TableRow key={g.id}>
            <TableCell className="font-medium">{g.name}</TableCell>
            <TableCell className="text-right tabular-nums">{g.responses}</TableCell>
            {columns.map((c) => (
              <TableCell key={c.key} className="text-right">
                <RatingValue value={g.metrics[c.key]} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function CommentsList({ comments, showCourse, limit }: { comments: ReportComment[]; showCourse?: boolean; limit?: number }) {
  const list = limit ? comments.slice(0, limit) : comments
  if (!list.length) return <p className="text-sm text-muted-foreground">No written comments for this selection.</p>
  return (
    <ul className="flex flex-col gap-2.5">
      {list.map((c, i) => (
        <li key={i} data-pdf-item className="rounded-lg bg-muted/60 p-3">
          <p className="flex gap-2 text-sm leading-relaxed whitespace-pre-line">
            <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-primary/70" aria-hidden="true" />
            <span>{c.comment}</span>
          </p>
          <p className="mt-1 pl-6 text-xs text-muted-foreground">
            {showCourse && `${c.course_name} · `}
            {c.batch_name} · {formatDateTime(c.submitted_at)}
          </p>
        </li>
      ))}
    </ul>
  )
}
