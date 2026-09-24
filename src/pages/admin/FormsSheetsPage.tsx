import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  CircleAlert,
  Copy,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  Loader2,
  PlugZap,
  RefreshCw,
  Unplug,
  Wrench,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import type { CourseSheetResult } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { adminKeys, useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/core/dates'
import { absoluteUrl, copyToClipboard } from '@/lib/utils'
import { adminApi, type BudgetedResult } from '@/services/adminApi'

function ResultList({ results }: { results: CourseSheetResult[] }) {
  if (!results.length) return null
  return (
    <ul className="mt-3 flex flex-col gap-1.5 text-sm" aria-live="polite">
      {results.map((r) => (
        <li key={r.course_id + r.status} className="flex items-start gap-2">
          {r.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
          <span>
            <strong>{r.course_name}</strong> — {r.status}: {r.message}{' '}
            {r.sheet_url && r.sheet_url.startsWith('http') && (
              <a href={r.sheet_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                open
              </a>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function FormsSheetsPage() {
  const qc = useQueryClient()
  const sheets = useQuery({ queryKey: adminKeys.sheets, queryFn: adminApi.sheets })
  const config = useAdminConfig()
  const [connectValue, setConnectValue] = useState('')
  const [batchResults, setBatchResults] = useState<CourseSheetResult[]>([])
  const [running, setRunning] = useState<'create-all' | 'sync-all' | null>(null)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  const master = useAdminMutation((input: Parameters<typeof adminApi.sheetAction>[0]) => adminApi.sheetAction(input), {
    success: (r, v) => {
      if (v.action === 'test') return null
      const seeded = r.seeded_tabs?.length ? ` Seeded: ${r.seeded_tabs.join(', ')}.` : ''
      return v.action === 'create-master'
        ? `Master spreadsheet created.${seeded}`
        : v.action === 'connect-master'
          ? `Master spreadsheet connected.${seeded}`
          : v.action === 'initialize'
            ? `Tabs checked.${seeded || ' Nothing to seed — existing data kept.'}`
            : 'Disconnected'
    },
    onSuccess: (r, v) => {
      if (v.action === 'test') {
        if (r.ok) toast.success(r.message)
        else toast.error(r.message)
      }
      if (v.action === 'connect-master') setConnectValue('')
    },
  })
  const courseSheet = useAdminMutation((v: { id: string; kind: 'create' | 'sync' }) =>
    v.kind === 'create' ? adminApi.createCourseSheet(v.id) : adminApi.syncCourseSheets({ course_id: v.id }).then((r) => r.results[0]),
  {
    onSuccess: (r) => (r.ok ? toast.success(`${r.course_name}: ${r.message}`) : toast.error(`${r.course_name}: ${r.message}`)),
  })
  const formToggle = useAdminMutation((v: { id: string; enabled: boolean }) =>
    adminApi.course({ action: 'patch', course_id: v.id, data: { form_enabled: v.enabled } }),
  )

  /** Calls a time-boxed endpoint repeatedly until no course is pending. */
  const runAll = async (kind: 'create-all' | 'sync-all') => {
    setRunning(kind)
    setBatchResults([])
    try {
      let res: BudgetedResult = kind === 'create-all' ? await adminApi.createAllCourseSheets() : await adminApi.syncCourseSheets({})
      const all = [...res.results]
      setBatchResults([...all])
      while (res.pending.length) {
        res = kind === 'create-all' ? await adminApi.createAllCourseSheets(res.pending) : await adminApi.syncCourseSheets({ course_ids: res.pending })
        all.push(...res.results)
        setBatchResults([...all])
      }
      const failed = all.filter((r) => !r.ok).length
      if (failed) toast.error(`${failed} of ${all.length} failed — see details below`)
      else toast.success(kind === 'create-all' ? 'All course sheets ready' : 'All course sheets synced')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setRunning(null)
      qc.invalidateQueries({ queryKey: adminKeys.all })
    }
  }

  if (sheets.isLoading) return <LoadingBlock rows={5} />
  if (sheets.error || !sheets.data) return <ErrorState error={sheets.error} onRetry={() => sheets.refetch()} />
  const { status, courses } = sheets.data
  const isLocal = status.adapter === 'local'
  const directEnabled = config.data?.settings.form.directFormsEnabled ?? true

  const copy = async (text: string, what: string) => ((await copyToClipboard(text)) ? toast.success(`${what} copied`) : toast.error('Could not copy'))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Forms & Sheets" description="Google Sheets connection, per-course spreadsheets and feedback links." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-5 text-success" /> Master spreadsheet
          </CardTitle>
          <CardDescription>All responses are stored here (tabs 01–12). Course and teacher data live in separate tabs.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {status.configured && !status.error ? <CheckCircle2 className="size-4 text-success" /> : <CircleAlert className="size-4 text-warning" />}
              <span className="font-medium">{status.configured ? status.master_title || 'Connected' : 'Not connected'}</span>
              <Badge variant="muted">{isLocal ? 'Local dev adapter (.data/)' : `Google · ${status.auth_mode}`}</Badge>
              {status.master_source !== 'none' && <Badge variant="outline">source: {status.master_source}</Badge>}
              {status.configured && (status.tabs_ok ? <Badge variant="success">All tabs present</Badge> : <Badge variant="warning">Missing: {status.missing_tabs.join(', ')}</Badge>)}
            </div>
            {status.service_account_email && (
              <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                Share sheets/folders with: <span className="font-mono">{status.service_account_email}</span>
                <Button variant="ghost" size="icon-sm" onClick={() => copy(status.service_account_email, 'Email')} aria-label="Copy service account email">
                  <Copy />
                </Button>
              </p>
            )}
            {status.error && <p className="text-destructive">{status.error}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            {status.master_spreadsheet_url.startsWith('http') && (
              <Button variant="outline" onClick={() => window.open(status.master_spreadsheet_url, '_blank', 'noopener')}>
                <ExternalLink /> Open Sheet
              </Button>
            )}
            <Button variant="outline" disabled={isLocal || master.isPending} onClick={() => master.mutate({ action: 'create-master' })}>
              {master.isPending && master.variables?.action === 'create-master' ? <Loader2 className="animate-spin" /> : <FilePlus2 />} Create Master Spreadsheet
            </Button>
            <Button variant="outline" disabled={!status.configured || master.isPending} onClick={() => master.mutate({ action: 'initialize' })}>
              <Wrench /> Initialize tabs / seed empty tabs
            </Button>
            <Button variant="outline" disabled={master.isPending} onClick={() => master.mutate({ action: 'test' })}>
              <PlugZap /> Test connection
            </Button>
            {status.master_source === 'settings' && (
              <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>
                <Unplug /> Disconnect
              </Button>
            )}
          </div>

          <form
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault()
              if (connectValue.trim()) master.mutate({ action: 'connect-master', spreadsheet: connectValue.trim() })
            }}
          >
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="connect">Connect Existing Master Spreadsheet</Label>
              <Input id="connect" placeholder="https://docs.google.com/spreadsheets/d/…" value={connectValue} onChange={(e) => setConnectValue(e.target.value)} disabled={isLocal} />
            </div>
            <Button type="submit" disabled={isLocal || !connectValue.trim() || master.isPending}>
              <Link2 /> Connect
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Connecting creates any missing tabs and seeds only empty metadata tabs — existing data is never overwritten.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Course forms &amp; separate sheets</CardTitle>
          <CardDescription>
            Master form: <span className="font-mono">{absoluteUrl('/')}</span>
            {!directEnabled && ' · Direct course forms are disabled in Settings.'}
          </CardDescription>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => copy(absoluteUrl('/'), 'Master form link')}>
              <Copy /> Copy master link
            </Button>
            <Button size="sm" disabled={!!running || !status.configured} onClick={() => runAll('create-all')}>
              {running === 'create-all' ? <Loader2 className="animate-spin" /> : <FilePlus2 />} Create Sheets for All Courses
            </Button>
            <Button variant="outline" size="sm" disabled={!!running || !status.configured} onClick={() => runAll('sync-all')}>
              {running === 'sync-all' ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync Existing Responses
            </Button>
          </div>
          <ResultList results={batchResults} />
        </CardHeader>
        <CardContent className="px-2 sm:px-5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Direct form</TableHead>
                <TableHead>Open</TableHead>
                <TableHead>Separate sheet</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courses.map((c) => {
                const busy = courseSheet.isPending && courseSheet.variables?.id === c.course_id
                return (
                  <TableRow key={c.course_id}>
                    <TableCell>
                      <p className="font-medium">{c.course_name}</p>
                      {!c.active && <Badge variant="muted">course disabled</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-xs">/f/{c.slug}</span>
                        <Button variant="ghost" size="icon-sm" onClick={() => copy(absoluteUrl(`/f/${c.slug}`), 'Link')} aria-label={`Copy ${c.course_name} link`}>
                          <Copy />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => window.open(`/f/${c.slug}`, '_blank', 'noopener')} aria-label={`Open ${c.course_name} form`}>
                          <ExternalLink />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={c.form_enabled}
                        onCheckedChange={(v) => formToggle.mutate({ id: c.course_id, enabled: v })}
                        aria-label={`${c.course_name} direct form open`}
                      />
                    </TableCell>
                    <TableCell className="text-xs">
                      {c.sheet_id ? (
                        <div>
                          {c.sheet_url.startsWith('http') ? (
                            <a href={c.sheet_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                              Open Sheet
                            </a>
                          ) : (
                            <span className="font-mono">{c.sheet_id}</span>
                          )}
                          <p className="text-muted-foreground">{c.sheet_synced_at ? `synced ${formatDateTime(c.sheet_synced_at)}` : 'not synced yet'}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.sheet_id ? (
                        <Button variant="outline" size="sm" disabled={busy || !!running} onClick={() => courseSheet.mutate({ id: c.course_id, kind: 'sync' })}>
                          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" disabled={busy || !!running || !status.configured} onClick={() => courseSheet.mutate({ id: c.course_id, kind: 'create' })}>
                          {busy ? <Loader2 className="animate-spin" /> : <FilePlus2 />} Create Separate Course Sheet
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
        title="Disconnect the master spreadsheet?"
        description="The app will fall back to MASTER_SPREADSHEET_ID from the environment (if set). No data in Google Sheets is deleted."
        confirmLabel="Disconnect"
        onConfirm={() => master.mutate({ action: 'disconnect-master' })}
      />
    </div>
  )
}
