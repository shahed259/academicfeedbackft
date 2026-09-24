import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import type { ReportFilter } from '@/types'
import { DateRangeFilter, FilterBar, SelectFilter } from '@/components/admin/FilterControls'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { ExportButtons } from '@/components/admin/reports/ExportButtons'
import { CourseReportView } from '@/components/admin/reports/ReportViews'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAdminConfig } from '@/hooks/useAdmin'
import { adminApi } from '@/services/adminApi'

/** Course analytics: totals, per-question averages, distributions, teachers, batches, trend, comments. */
export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  const config = useAdminConfig()
  const [filter, setFilter] = useState<ReportFilter>({})
  const report = useQuery({
    queryKey: ['admin', 'course-report', courseId, filter],
    queryFn: () => adminApi.courseReport({ ...filter, course_id: courseId }),
  })
  const course = config.data?.courses.find((c) => c.course_id === courseId)

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/admin/courses">
          <ArrowLeft /> Courses
        </Link>
      </Button>
      <PageHeader
        title={course?.course_name ?? 'Course analytics'}
        description={
          course && (
            <span className="flex flex-wrap items-center gap-2">
              {course.active ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Disabled</Badge>}
              <span className="font-mono text-xs">/f/{course.custom_form_slug}</span>
            </span>
          )
        }
        actions={
          <>
            {course && (
              <Button variant="outline" size="sm" onClick={() => window.open(`/f/${course.custom_form_slug}`, '_blank', 'noopener')}>
                <ExternalLink /> Open form
              </Button>
            )}
            {config.data && <ExportButtons report={report.data} settings={config.data.settings.reports} />}
          </>
        }
      />
      <FilterBar>
        <SelectFilter
          id="batch"
          label="Batch"
          allLabel="All batches"
          value={filter.batch_id}
          onChange={(batch_id) => setFilter((f) => ({ ...f, batch_id }))}
          options={(config.data?.batches ?? []).map((b) => ({ value: b.batch_id, label: b.batch_name }))}
        />
        <DateRangeFilter from={filter.from} to={filter.to} onChange={(r) => setFilter((f) => ({ ...f, ...r }))} />
      </FilterBar>
      {report.isLoading && <LoadingBlock rows={5} />}
      {report.error && <ErrorState error={report.error} onRetry={() => report.refetch()} />}
      {report.data && <CourseReportView report={report.data} options={{ includeCharts: true, includeComments: true, commentLimit: 30 }} />}
    </div>
  )
}
