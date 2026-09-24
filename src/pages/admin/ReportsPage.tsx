import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, Loader2 } from 'lucide-react'
import type { AdminConfig, AnyReport, ReportFilter } from '@/types'
import { DateRangeFilter, FilterBar, SelectFilter } from '@/components/admin/FilterControls'
import { ResponsesTable } from '@/components/admin/ResponsesTable'
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { ExportButtons } from '@/components/admin/reports/ExportButtons'
import { BatchReportView, CourseReportView, CustomReportView, TeacherReportView } from '@/components/admin/reports/ReportViews'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAdminConfig } from '@/hooks/useAdmin'
import { CORE_KEYS } from '@/lib/core/constants'
import { formatDateTime } from '@/lib/core/dates'
import { adminApi } from '@/services/adminApi'

type Kind = 'course' | 'teacher' | 'batch' | 'custom'

const FETCHERS: Record<Kind, (f: ReportFilter) => Promise<AnyReport>> = {
  course: (f) => adminApi.courseReport(f),
  teacher: (f) => adminApi.teacherReport(f),
  batch: (f) => adminApi.batchReport(f),
  custom: (f) => adminApi.customReport(f),
}

const BUTTON: Record<Kind, string> = {
  course: 'Generate Course Report',
  teacher: 'Generate Teacher Report',
  batch: 'Generate Batch Report',
  custom: 'Generate Custom Report',
}

function ReportPanel({ kind, config, initial }: { kind: Kind; config: AdminConfig; initial: ReportFilter }) {
  const [filter, setFilter] = useState<ReportFilter>(initial)
  const [submitted, setSubmitted] = useState<ReportFilter | null>(initial.course_id || initial.teacher_id ? initial : null)
  const report = useQuery({
    queryKey: ['admin', 'report', kind, submitted],
    queryFn: () => FETCHERS[kind](submitted!),
    enabled: submitted !== null,
  })
  const set = (patch: Partial<ReportFilter>) => setFilter((f) => ({ ...f, ...patch }))
  const needs = kind === 'course' ? !filter.course_id : kind === 'teacher' ? !filter.teacher_id : false
  const batches = config.batches.map((b) => ({ value: b.batch_id, label: b.batch_name }))
  const courses = config.courses.map((c) => ({ value: c.course_id, label: c.course_name }))
  const teacher = config.teachers.find((t) => t.teacher_id === filter.teacher_id)
  const courseQ = (key: string) => config.questions.find((q) => q.key === key)
  const reasons = [...new Set([...(courseQ(CORE_KEYS.courseImprovement)?.options ?? []), ...(courseQ(CORE_KEYS.teacherImprovement)?.options ?? [])])]
  const display = { includeCharts: true, includeComments: true, commentLimit: 40 }

  return (
    <div>
      <FilterBar>
        {kind === 'course' && <SelectFilter id={`${kind}-course`} label="Course" value={filter.course_id} onChange={(course_id) => set({ course_id })} options={courses} />}
        {(kind === 'teacher' || kind === 'custom') && (
          <SelectFilter
            id={`${kind}-teacher`}
            label="Teacher"
            allLabel={kind === 'custom' ? 'All teachers' : undefined}
            value={filter.teacher_id}
            onChange={(teacher_id) => set({ teacher_id, course_id: undefined })}
            options={config.teachers.map((t) => ({ value: t.teacher_id, label: t.name }))}
          />
        )}
        {(kind === 'teacher' || kind === 'custom') && (
          <SelectFilter
            id={`${kind}-course-opt`}
            label="Course (optional)"
            allLabel="All courses"
            value={filter.course_id}
            onChange={(course_id) => set({ course_id })}
            options={kind === 'teacher' && teacher ? courses.filter((c) => teacher.assigned_courses.includes(c.value)) : courses}
          />
        )}
        <SelectFilter id={`${kind}-batch`} label="Batch" allLabel="All batches" value={filter.batch_id} onChange={(batch_id) => set({ batch_id })} options={batches} />
        <DateRangeFilter from={filter.from} to={filter.to} onChange={(r) => set(r)} />
        {kind === 'custom' && (
          <>
            {(['min_rating', 'max_rating'] as const).map((k) => (
              <div key={k} className="flex w-full flex-col gap-1.5 sm:w-28">
                <Label htmlFor={k} className="text-xs text-muted-foreground">
                  {k === 'min_rating' ? 'Min rating' : 'Max rating'}
                </Label>
                <Input
                  id={k}
                  type="number"
                  min={1}
                  max={5}
                  className="h-10"
                  value={filter[k] ?? ''}
                  onChange={(e) => set({ [k]: e.target.value ? Math.min(5, Math.max(1, Number(e.target.value))) : undefined })}
                />
              </div>
            ))}
            <SelectFilter
              id="pace"
              label="Course pace"
              allLabel="Any pace"
              value={filter.course_pace}
              onChange={(course_pace) => set({ course_pace })}
              options={(courseQ(CORE_KEYS.coursePace)?.options ?? []).map((o) => ({ value: o, label: o }))}
            />
            <SelectFilter
              id="reason"
              label="Improvement reason"
              allLabel="Any reason"
              value={filter.improvement_reason}
              onChange={(improvement_reason) => set({ improvement_reason })}
              options={reasons.map((o) => ({ value: o, label: o }))}
            />
          </>
        )}
        <Button className="h-10" disabled={needs || report.isFetching} onClick={() => setSubmitted({ ...filter })}>
          {report.isFetching ? <Loader2 className="animate-spin" /> : <BarChart3 />} {BUTTON[kind]}
        </Button>
      </FilterBar>

      {!submitted && <EmptyState title="Choose filters and generate a report" description="Reports use simple averages of the 1–5 ratings. Export as PDF, Excel or CSV." />}
      {report.isLoading && <LoadingBlock rows={5} />}
      {report.error && <ErrorState error={report.error} onRetry={() => report.refetch()} />}
      {report.data && (
        <div>
          <div className="mb-4 flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{report.data.title}</p>
              <p className="text-xs text-muted-foreground">
                Generated {formatDateTime(report.data.generated_at)} · latest response per student per course is counted
              </p>
            </div>
            <ExportButtons report={report.data} settings={config.settings.reports} />
          </div>
          {report.data.kind === 'course' && <CourseReportView report={report.data} options={display} />}
          {report.data.kind === 'teacher' && <TeacherReportView report={report.data} options={display} />}
          {report.data.kind === 'batch' && <BatchReportView report={report.data} options={display} />}
          {report.data.kind === 'custom' && <CustomReportView report={report.data} options={display} />}
        </div>
      )}
    </div>
  )
}

export default function ReportsPage() {
  const [params, setParams] = useSearchParams()
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const tab = params.get('tab') ?? 'course'
  if (isLoading) return <LoadingBlock rows={4} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />
  const initial: ReportFilter = { course_id: params.get('course_id') ?? undefined, teacher_id: params.get('teacher_id') ?? undefined }

  return (
    <div>
      <PageHeader title="Reports" description="Course-wise and teacher-wise reports with PDF, Excel and CSV export." />
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="course">Course Reports</TabsTrigger>
          <TabsTrigger value="teacher">Teacher Reports</TabsTrigger>
          <TabsTrigger value="batch">Batch Reports</TabsTrigger>
          <TabsTrigger value="students">Student Responses</TabsTrigger>
          <TabsTrigger value="custom">Custom Report</TabsTrigger>
        </TabsList>
        <TabsContent value="course">
          <ReportPanel kind="course" config={config} initial={tab === 'course' ? initial : {}} />
        </TabsContent>
        <TabsContent value="teacher">
          <ReportPanel kind="teacher" config={config} initial={tab === 'teacher' ? initial : {}} />
        </TabsContent>
        <TabsContent value="batch">
          <ReportPanel kind="batch" config={config} initial={{}} />
        </TabsContent>
        <TabsContent value="students">
          <ResponsesTable config={config} />
        </TabsContent>
        <TabsContent value="custom">
          <ReportPanel kind="custom" config={config} initial={{}} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
