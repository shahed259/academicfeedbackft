import type { BatchReport, CourseReport, CustomReport, TeacherReport } from '@/types'
import { CORE_KEYS } from '@/lib/core/constants'
import { formatRating } from '@/lib/core/stats'
import { AverageBars } from '@/components/charts/AverageBars'
import { GroupedBars } from '@/components/charts/GroupedBars'
import { SERIES } from '@/components/charts/theme'
import { EmptyState } from '../common'
import {
  BreakdownTable,
  CommentsList,
  MetricGrid,
  OptionDistributionBlock,
  RatingDistributionChart,
  ReportSection,
  TrendBlock,
} from './blocks'

export interface ReportDisplayOptions {
  includeComments: boolean
  includeCharts: boolean
  /** Limit comments on screen (PDF shows all). */
  commentLimit?: number
}

const DEFAULT_OPTIONS: ReportDisplayOptions = { includeComments: true, includeCharts: true }

function NoResponses() {
  return <EmptyState title="No responses for this selection" description="Try a wider date range or a different batch." />
}

export function CourseReportView({ report, options = DEFAULT_OPTIONS }: { report: CourseReport; options?: ReportDisplayOptions }) {
  if (!report.total_responses) return <NoResponses />
  return (
    <div data-pdf-root className="flex flex-col gap-4">
      <MetricGrid total={report.total_responses} metrics={report.metrics} overallKey={CORE_KEYS.courseOverall} />
      {options.includeCharts && (
        <div className="grid gap-4 lg:grid-cols-2">
          {report.overall && (
            <ReportSection title="Overall course rating distribution" description={`Average ${formatRating(report.overall.average)} from ${report.overall.count} ratings`}>
              <RatingDistributionChart metric={report.overall} />
            </ReportSection>
          )}
          <ReportSection title="Average per question" description="1–5 scale">
            <AverageBars data={report.metrics.map((m) => ({ name: m.label.length > 28 ? `${m.label.slice(0, 26)}…` : m.label, value: m.average }))} />
          </ReportSection>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {report.distributions.map((d) => (
          <OptionDistributionBlock key={d.key} dist={d} />
        ))}
      </div>
      <ReportSection title="Teachers of this course" description="Teacher ratings are computed only from teacher questions (never mixed with course ratings).">
        <BreakdownTable groups={report.teachers} columns={report.teacher_columns} nameLabel="Teacher" />
      </ReportSection>
      {report.batch_comparison.length > 1 && options.includeCharts && (
        <ReportSection title="Batch comparison" description="Average overall course rating per batch">
          <GroupedBars
            data={report.batch_comparison.map((b) => ({ name: b.name, overall: b.overall }))}
            series={[{ key: 'overall', label: 'Overall course rating' }]}
            height={200}
          />
        </ReportSection>
      )}
      {options.includeCharts && <TrendBlock trend={report.trend} />}
      {options.includeComments && (
        <ReportSection title={`Student comments (${report.comments.length})`}>
          <CommentsList comments={report.comments} limit={options.commentLimit} />
        </ReportSection>
      )}
    </div>
  )
}

export function TeacherReportView({ report, options = DEFAULT_OPTIONS }: { report: TeacherReport; options?: ReportDisplayOptions }) {
  if (!report.total_responses) return <NoResponses />
  const cols = report.metrics.map((m) => ({ key: m.key, label: m.label }))
  return (
    <div data-pdf-root className="flex flex-col gap-4">
      <MetricGrid total={report.total_responses} totalLabel="Total ratings" metrics={report.metrics} overallKey={CORE_KEYS.teacherOverall} />
      <ReportSection title="Course-wise breakdown" description="Same teacher, separated per course">
        <BreakdownTable groups={report.course_breakdown} columns={cols} nameLabel="Course" />
      </ReportSection>
      {options.includeCharts && (
        <div className="grid gap-4 lg:grid-cols-2">
          {report.overall && (
            <ReportSection title="Overall teacher rating distribution" description={`Average ${formatRating(report.overall.average)}`}>
              <RatingDistributionChart metric={report.overall} />
            </ReportSection>
          )}
          <ReportSection title="Course comparison" description="Average overall teacher rating per course">
            <AverageBars data={report.course_breakdown.map((c) => ({ name: c.name, value: c.overall }))} color={SERIES[1]} />
          </ReportSection>
        </div>
      )}
      <ReportSection title="Batch-wise breakdown">
        {options.includeCharts && report.batch_breakdown.length > 1 && (
          <AverageBars data={report.batch_breakdown.map((b) => ({ name: b.name, value: b.overall }))} color={SERIES[1]} label="Overall teacher rating" />
        )}
        <BreakdownTable groups={report.batch_breakdown} columns={cols} nameLabel="Batch" />
      </ReportSection>
      <div className="grid gap-4 lg:grid-cols-2">
        {report.distributions.map((d) => (
          <OptionDistributionBlock key={d.key} dist={d} />
        ))}
      </div>
      {options.includeCharts && <TrendBlock trend={report.trend} />}
      {options.includeComments && (
        <ReportSection title={`Related written feedback (${report.comments.length})`} description="Course comments from students who rated this teacher in that course">
          <CommentsList comments={report.comments} showCourse limit={options.commentLimit} />
        </ReportSection>
      )}
    </div>
  )
}

export function BatchReportView({ report, options = DEFAULT_OPTIONS }: { report: BatchReport; options?: ReportDisplayOptions }) {
  if (!report.total_submissions) return <NoResponses />
  const metric = (label: string, value: string | number) => (
    <div className="rounded-xl border bg-card p-4 shadow-soft">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  )
  return (
    <div data-pdf-root className="flex flex-col gap-4">
      <div data-pdf-block className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {metric('Submissions', report.total_submissions)}
        {metric('Students', report.total_students)}
        {metric('Avg course rating', formatRating(report.course_average))}
        {metric('Avg teacher rating', formatRating(report.teacher_average))}
        {metric('Avg program rating', formatRating(report.program?.average ?? null))}
      </div>
      {options.includeCharts && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ReportSection title="Courses — average overall rating">
            <AverageBars data={report.courses.map((c) => ({ name: c.name, value: c.overall }))} />
          </ReportSection>
          <ReportSection title="Teachers — average overall rating" description="Internal review only">
            <AverageBars data={report.teachers.map((t) => ({ name: t.name, value: t.overall }))} color={SERIES[1]} />
          </ReportSection>
        </div>
      )}
      <ReportSection title="Courses">
        <BreakdownTable groups={report.courses} columns={report.course_columns} nameLabel="Course" />
      </ReportSection>
      <ReportSection title="Teachers">
        <BreakdownTable groups={report.teachers} columns={report.teacher_columns} nameLabel="Teacher" />
      </ReportSection>
      <div className="grid gap-4 lg:grid-cols-2">
        {report.program_distributions.map((d) => (
          <OptionDistributionBlock key={d.key} dist={d} />
        ))}
      </div>
      {options.includeCharts && <TrendBlock trend={report.trend} title="Program feedback" />}
      {options.includeComments && (
        <ReportSection title={`Suggestions (${report.suggestions.length})`}>
          <CommentsList comments={report.suggestions} limit={options.commentLimit} />
        </ReportSection>
      )}
    </div>
  )
}

export function CustomReportView({ report, options = DEFAULT_OPTIONS }: { report: CustomReport; options?: ReportDisplayOptions }) {
  if (!report.course_rows && !report.teacher_rows) return <NoResponses />
  return (
    <div data-pdf-root className="flex flex-col gap-4">
      <div data-pdf-block className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Course responses', report.course_rows],
          ['Teacher responses', report.teacher_rows],
          ['Avg overall course', formatRating(report.course_overall)],
          ['Avg overall teacher', formatRating(report.teacher_overall)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-card p-4 shadow-soft">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      {options.includeCharts && (
        <ReportSection title="Average per question" description="Course and teacher questions are shown separately">
          <AverageBars data={report.metrics.map((m) => ({ name: m.label.length > 30 ? `${m.label.slice(0, 28)}…` : m.label, value: m.average }))} />
        </ReportSection>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {report.distributions.map((d) => (
          <OptionDistributionBlock key={d.key} dist={d} />
        ))}
      </div>
      {report.tables
        .filter((t) => t.name.endsWith('Responses'))
        .map((t) => (
          <ReportSection key={t.name} title={`${t.name} (${t.rows.length})`} description="First 50 rows — export for all">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    {t.columns.map((c) => (
                      <th key={c} className="max-w-48 px-2 py-1.5 font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {r.map((cell, j) => (
                        <td key={j} className="max-w-48 truncate px-2 py-1.5" title={String(cell)}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ReportSection>
        ))}
    </div>
  )
}
