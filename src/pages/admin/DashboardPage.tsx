import { useQuery } from '@tanstack/react-query'
import { BookOpen, CalendarCheck, CalendarDays, GraduationCap, MessageSquareText, RefreshCw, Star, Users } from 'lucide-react'
import { AverageBars } from '@/components/charts/AverageBars'
import { GroupedBars } from '@/components/charts/GroupedBars'
import { TrendChart } from '@/components/charts/TrendChart'
import { SERIES } from '@/components/charts/theme'
import { ChartCard, ErrorState, LoadingBlock, PageHeader, StatCard } from '@/components/admin/common'
import { Button } from '@/components/ui/button'
import { adminKeys } from '@/hooks/useAdmin'
import { formatDateTime } from '@/lib/core/dates'
import { formatRating } from '@/lib/core/stats'
import { adminApi } from '@/services/adminApi'

export default function DashboardPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: adminKeys.summary, queryFn: adminApi.summary })

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={data ? `Updated ${formatDateTime(data.generated_at)}` : 'Overview of all feedback'}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'animate-spin' : undefined} /> Refresh
          </Button>
        }
      />
      {isLoading && <LoadingBlock rows={6} />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
            <StatCard label="Total Responses" value={data.total_responses} icon={<MessageSquareText className="size-5" />} />
            {data.batch_counts.map((b) => (
              <StatCard key={b.batch_id} label={`${b.batch_name} Responses`} value={b.responses} icon={<Users className="size-5" />} />
            ))}
            <StatCard label="Active Courses" value={data.active_courses} icon={<BookOpen className="size-5" />} />
            <StatCard label="Active Teachers" value={data.active_teachers} icon={<GraduationCap className="size-5" />} />
            <StatCard label="Avg Course Rating" value={formatRating(data.average_course_rating)} hint="Overall course rating, out of 5" icon={<Star className="size-5" />} tone="brand" />
            <StatCard label="Avg Teacher Rating" value={formatRating(data.average_teacher_rating)} hint="Overall teacher rating, out of 5" icon={<Star className="size-5" />} tone="brand" />
            <StatCard label="Responses Today" value={data.responses_today} icon={<CalendarCheck className="size-5" />} />
            <StatCard label="Responses This Week" value={data.responses_this_week} hint="Last 7 days" icon={<CalendarDays className="size-5" />} />
          </div>

          <ChartCard title="Responses over time" description="Submissions per day, last 30 days">
            <TrendChart data={data.responses_over_time} />
          </ChartCard>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard title="Course average comparison" description="Average overall course rating (1–5), in course order">
              <AverageBars data={data.course_averages.map((c) => ({ name: c.name, value: c.overall, responses: c.responses }))} label="Avg course rating" />
            </ChartCard>
            <ChartCard title="Teacher average comparison" description="Average overall teacher rating (1–5), in teacher order — for internal review only">
              <AverageBars
                data={data.teacher_averages.map((t) => ({ name: t.name, value: t.overall, responses: t.responses }))}
                color={SERIES[1]}
                label="Avg teacher rating"
              />
            </ChartCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard title="Batch comparison — ratings" description="Average overall ratings per batch (1–5)">
              <GroupedBars
                data={data.batch_comparison.map((b) => ({ name: b.batch_name, course: b.course_average, teacher: b.teacher_average }))}
                series={[
                  { key: 'course', label: 'Course rating' },
                  { key: 'teacher', label: 'Teacher rating' },
                ]}
              />
            </ChartCard>
            <ChartCard title="Batch comparison — responses" description="Number of submissions per batch">
              <GroupedBars
                data={data.batch_comparison.map((b) => ({ name: b.batch_name, responses: b.responses }))}
                series={[{ key: 'responses', label: 'Responses' }]}
                domain={[0, 'auto']}
              />
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  )
}
