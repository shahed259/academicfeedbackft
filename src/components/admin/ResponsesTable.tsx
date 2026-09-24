import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, FileDown, FileSpreadsheet, Loader2, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { AdminConfig } from '@/types'
import { DateRangeFilter, FilterBar, SelectFilter } from './FilterControls'
import { EmptyState, ErrorState, LoadingBlock, RatingValue } from './common'
import { ResponseDetailSheet } from './ResponseDetailSheet'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebounced } from '@/hooks/useDebounced'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/core/dates'
import { downloadCsv } from '@/lib/export/csv'
import { responsesToTable } from '@/lib/export/responses'
import { adminApi, type ResponsesQuery } from '@/services/adminApi'

const PAGE_SIZE = 25

/** Filterable, paged list of submissions with export — used by Responses and Reports › Student Responses. */
export function ResponsesTable({ config, initial = {} }: { config: AdminConfig; initial?: ResponsesQuery }) {
  const [filter, setFilter] = useState<ResponsesQuery>(initial)
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null)
  const q = useDebounced(filter.q ?? '')
  const query = { ...filter, q, page, page_size: PAGE_SIZE }
  const result = useQuery({ queryKey: ['admin', 'responses', query], queryFn: () => adminApi.responses(query) })
  const update = (patch: Partial<ResponsesQuery>) => {
    setFilter((f) => ({ ...f, ...patch }))
    setPage(1)
  }
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id

  const exportAll = async (kind: 'csv' | 'xlsx') => {
    setExporting(kind)
    try {
      const all = await adminApi.responses({ ...filter, q, page: 1, page_size: 5000 })
      const table = responsesToTable(all.items, config)
      const name = `student-responses-${new Date().toISOString().slice(0, 10)}`
      if (kind === 'csv') downloadCsv(table, `${name}.csv`)
      else {
        const { downloadExcel } = await import('@/lib/export/excel')
        await downloadExcel([table], `${name}.xlsx`)
      }
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed'))
    } finally {
      setExporting(null)
    }
  }

  const totalPages = result.data ? Math.max(1, Math.ceil(result.data.total / PAGE_SIZE)) : 1

  return (
    <div>
      <FilterBar>
        <div className="flex w-full flex-1 flex-col gap-1.5 sm:min-w-56">
          <Label htmlFor="resp-q" className="text-xs text-muted-foreground">
            Search
          </Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="resp-q" className="h-10 pl-9" placeholder="Name, mobile, login no., ID…" value={filter.q ?? ''} onChange={(e) => update({ q: e.target.value })} />
          </div>
        </div>
        <SelectFilter
          id="r-batch"
          label="Batch"
          allLabel="All batches"
          value={filter.batch_id}
          onChange={(batch_id) => update({ batch_id })}
          options={config.batches.map((b) => ({ value: b.batch_id, label: b.batch_name }))}
          className="w-full sm:w-40"
        />
        <SelectFilter
          id="r-course"
          label="Course"
          allLabel="All courses"
          value={filter.course_id}
          onChange={(course_id) => update({ course_id })}
          options={config.courses.map((c) => ({ value: c.course_id, label: c.course_name }))}
          className="w-full sm:w-44"
        />
        <SelectFilter
          id="r-status"
          label="Status"
          allLabel="Any status"
          value={filter.status}
          onChange={(status) => update({ status })}
          options={[
            { value: 'submitted', label: 'Submitted' },
            { value: 'reset', label: 'Reset' },
            { value: 'void', label: 'Excluded' },
          ]}
          className="w-full sm:w-36"
        />
        <DateRangeFilter from={filter.from} to={filter.to} onChange={(r) => update(r)} />
      </FilterBar>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{result.data ? `${result.data.total} responses` : ' '}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={!!exporting || !result.data?.total} onClick={() => exportAll('xlsx')}>
            {exporting === 'xlsx' ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />} Excel
          </Button>
          <Button variant="outline" size="sm" disabled={!!exporting || !result.data?.total} onClick={() => exportAll('csv')}>
            {exporting === 'csv' ? <Loader2 className="animate-spin" /> : <FileDown />} CSV
          </Button>
        </div>
      </div>

      {result.isLoading && <LoadingBlock rows={6} />}
      {result.error && <ErrorState error={result.error} onRetry={() => result.refetch()} />}
      {result.data &&
        (result.data.items.length === 0 ? (
          <EmptyState title="No responses match these filters" />
        ) : (
          <Card className="py-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Courses</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.items.map((item) => (
                  <TableRow key={item.submission.submission_id} className="cursor-pointer" onClick={() => setOpenId(item.submission.submission_id)}>
                    <TableCell className="text-xs whitespace-nowrap">{formatDateTime(item.submission.submitted_at)}</TableCell>
                    <TableCell>
                      <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpenId(item.submission.submission_id)}>
                        {item.student?.name ?? 'Unknown'}
                      </button>
                      <p className="font-mono text-xs text-muted-foreground">{item.student?.website_login_number}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{batchName(item.submission.batch_id)}</TableCell>
                    <TableCell className="max-w-64 text-xs">{item.course_names.join(', ')}</TableCell>
                    <TableCell>
                      <RatingValue value={item.overall_program_rating} />
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.submission.status === 'submitted' ? 'success' : item.submission.status === 'reset' ? 'warning' : 'muted'}>
                        {item.submission.status === 'void' ? 'excluded' : item.submission.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-end gap-2 px-4 py-2">
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button variant="outline" size="icon-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                <ChevronRight />
              </Button>
            </div>
          </Card>
        ))}
      <ResponseDetailSheet
        key={openId ?? "none"}
        config={config}
        item={result.data?.items.find((i) => i.submission.submission_id === openId) ?? null}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
    </div>
  )
}
