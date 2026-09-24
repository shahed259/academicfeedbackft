import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { FilterBar, SelectFilter } from '@/components/admin/FilterControls'
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAdminConfig } from '@/hooks/useAdmin'
import { useDebounced } from '@/hooks/useDebounced'
import { formatDateTime } from '@/lib/core/dates'
import { adminApi } from '@/services/adminApi'

export default function StudentsPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const batch = params.get('batch_id') ?? undefined
  const debounced = useDebounced(q)
  const config = useAdminConfig()
  const result = useQuery({ queryKey: ['admin', 'students', debounced, batch], queryFn: () => adminApi.students(debounced, batch) })
  const batchName = (id: string) => config.data?.batches.find((b) => b.batch_id === id)?.batch_name ?? id
  const courseName = (id: string) => config.data?.courses.find((c) => c.course_id === id)?.short_name ?? id

  return (
    <div>
      <PageHeader title="Students" description="Search by name, mobile number, website login number, Facebook ID or school." />
      <FilterBar>
        <div className="flex w-full flex-1 flex-col gap-1.5">
          <Label htmlFor="student-search" className="text-xs text-muted-foreground">
            Search
          </Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="student-search"
              className="h-10 pl-9"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setParams((p) => {
                  if (e.target.value) p.set('q', e.target.value)
                  else p.delete('q')
                  return p
                }, { replace: true })
              }}
              placeholder="Name, 01XXXXXXXXX, facebook…, school"
            />
          </div>
        </div>
        <SelectFilter
          id="batch"
          label="Batch"
          allLabel="All batches"
          value={batch}
          onChange={(v) =>
            setParams((p) => {
              if (v) p.set('batch_id', v)
              else p.delete('batch_id')
              return p
            }, { replace: true })
          }
          options={(config.data?.batches ?? []).map((b) => ({ value: b.batch_id, label: b.batch_name }))}
        />
      </FilterBar>

      {result.isLoading && <LoadingBlock rows={6} />}
      {result.error && <ErrorState error={result.error} onRetry={() => result.refetch()} />}
      {result.data &&
        (result.data.items.length === 0 ? (
          <EmptyState title="No students found" description={q ? 'Try another search term.' : 'Students appear here after their first submission.'} />
        ) : (
          <Card className="py-2">
            <p className="px-4 pt-2 text-xs text-muted-foreground">
              {result.data.total} student{result.data.total === 1 ? '' : 's'}
              {result.data.total > result.data.items.length && ` (showing first ${result.data.items.length})`}
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Login no.</TableHead>
                  <TableHead>School</TableHead>
                  <TableHead>Courses</TableHead>
                  <TableHead>Latest</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.items.map((s) => (
                  <TableRow key={s.student_uuid}>
                    <TableCell className="font-medium">
                      <Link className="text-primary hover:underline" to={`/admin/students/${s.student_uuid}`}>
                        {s.name}
                      </Link>
                      {s.last_status === 'reset' && (
                        <Badge variant="warning" className="ml-2">
                          reset
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{batchName(s.batch_id)}</TableCell>
                    <TableCell className="font-mono text-xs">{s.mobile_number}</TableCell>
                    <TableCell className="font-mono text-xs">{s.website_login_number}</TableCell>
                    <TableCell className="max-w-48 truncate" title={s.school_name}>
                      {s.school_name}
                    </TableCell>
                    <TableCell className="max-w-56 truncate text-xs">{s.course_ids.map(courseName).join(', ')}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{formatDateTime(s.latest_submission_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ))}
    </div>
  )
}
