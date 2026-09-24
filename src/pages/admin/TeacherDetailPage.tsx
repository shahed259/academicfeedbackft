import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import type { ReportFilter } from '@/types'
import { DateRangeFilter, FilterBar, SelectFilter } from '@/components/admin/FilterControls'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { ExportButtons } from '@/components/admin/reports/ExportButtons'
import { TeacherReportView } from '@/components/admin/reports/ReportViews'
import { TeacherAvatar } from '@/components/feedback/TeacherAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAdminConfig } from '@/hooks/useAdmin'
import { adminApi } from '@/services/adminApi'

/** Teacher analytics: overall view plus course-specific and batch-specific breakdowns. */
export default function TeacherDetailPage() {
  const { teacherId = '' } = useParams()
  const config = useAdminConfig()
  const [filter, setFilter] = useState<ReportFilter>({})
  const report = useQuery({
    queryKey: ['admin', 'teacher-report', teacherId, filter],
    queryFn: () => adminApi.teacherReport({ ...filter, teacher_id: teacherId }),
  })
  const teacher = config.data?.teachers.find((t) => t.teacher_id === teacherId)
  const courses = (config.data?.courses ?? []).filter((c) => teacher?.assigned_courses.includes(c.course_id))

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/admin/teachers">
          <ArrowLeft /> Teachers
        </Link>
      </Button>
      <div className="mb-2 flex items-center gap-3">{teacher && <TeacherAvatar name={teacher.name} photoUrl={teacher.photo_url} className="size-14 text-base" />}</div>
      <PageHeader
        title={teacher?.name ?? 'Teacher analytics'}
        description={
          teacher && (
            <span className="flex flex-wrap gap-1.5">
              {courses.map((c) => (
                <Badge key={c.course_id} variant="secondary">
                  {c.course_name}
                </Badge>
              ))}
            </span>
          )
        }
        actions={config.data && <ExportButtons report={report.data} settings={config.data.settings.reports} />}
      />
      <FilterBar>
        <SelectFilter
          id="course"
          label="Course"
          allLabel="All courses"
          value={filter.course_id}
          onChange={(course_id) => setFilter((f) => ({ ...f, course_id }))}
          options={courses.map((c) => ({ value: c.course_id, label: c.course_name }))}
        />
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
      {report.data && <TeacherReportView report={report.data} options={{ includeCharts: true, includeComments: true, commentLimit: 30 }} />}
    </div>
  )
}
