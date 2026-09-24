import { useState } from 'react'
import { FileDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { AnyReport, AppSettings } from '@/types'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/core/dates'
import { downloadCsv } from '@/lib/export/csv'
import { fileSlug, primaryTable } from '@/lib/export/tables'
import { BatchReportView, CourseReportView, CustomReportView, TeacherReportView } from './ReportViews'

function describe(report: AnyReport) {
  const f = report.filters
  const dateRange = f.from || f.to ? `${f.from ?? '…'} → ${f.to ?? '…'}` : 'All time'
  switch (report.kind) {
    case 'course':
      return { type: 'Course Report', subject: report.course.course_name, batch: report.batch_name, dateRange }
    case 'teacher':
      return { type: 'Teacher Report', subject: `${report.teacher.name} · ${report.course_name}`, batch: report.batch_name, dateRange }
    case 'batch':
      return { type: 'Batch Report', subject: report.batch_name, batch: report.batch_name, dateRange }
    case 'custom':
      return { type: 'Custom Report', subject: 'Filtered responses', batch: f.batch_id ?? 'All batches', dateRange }
  }
}

function ReportBody({ report, settings }: { report: AnyReport; settings: AppSettings['reports'] }) {
  const options = { includeCharts: settings.includeCharts, includeComments: settings.includeComments }
  switch (report.kind) {
    case 'course':
      return <CourseReportView report={report} options={options} />
    case 'teacher':
      return <TeacherReportView report={report} options={options} />
    case 'batch':
      return <BatchReportView report={report} options={options} />
    case 'custom':
      return <CustomReportView report={report} options={options} />
  }
}

export function ExportButtons({ report, settings, disabled }: { report: AnyReport | undefined; settings: AppSettings['reports']; disabled?: boolean }) {
  const [busy, setBusy] = useState<'pdf' | 'xlsx' | 'csv' | null>(null)
  const off = disabled || !report || busy !== null

  const run = async (kind: 'pdf' | 'xlsx' | 'csv') => {
    if (!report) return
    setBusy(kind)
    const d = describe(report)
    const base = `${fileSlug(d.type)}-${fileSlug(d.subject)}-${new Date().toISOString().slice(0, 10)}`
    try {
      if (kind === 'csv') downloadCsv(primaryTable(report.tables), `${base}.csv`)
      if (kind === 'xlsx') {
        const { downloadExcel } = await import('@/lib/export/excel')
        await downloadExcel(report.tables, `${base}.xlsx`)
      }
      if (kind === 'pdf') {
        const { generatePdf } = await import('@/lib/export/pdf')
        await generatePdf({
          header: {
            institution: settings.institutionName,
            reportTitle: settings.defaultPdfTitle,
            reportType: d.type,
            subject: d.subject,
            batch: d.batch,
            dateRange: d.dateRange,
            generatedAt: formatDateTime(report.generated_at),
            logoUrl: settings.includeLogo ? '/logo/logo-256.webp' : undefined,
          },
          body: <ReportBody report={report} settings={settings} />,
          filename: `${base}.pdf`,
          footer: `${settings.institutionName} - ${d.type} - confidential, for internal academic use`,
        })
      }
      toast.success(`${kind.toUpperCase()} downloaded`)
    } catch (error) {
      console.error(error)
      toast.error(`Could not create the ${kind.toUpperCase()} file. Please try again.`)
    } finally {
      setBusy(null)
    }
  }

  const icon = (k: typeof busy, Icon: typeof FileText) => (busy === k ? <Loader2 className="animate-spin" /> : <Icon />)
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" disabled={off} onClick={() => run('pdf')}>
        {icon('pdf', FileText)} PDF
      </Button>
      <Button variant="outline" size="sm" disabled={off} onClick={() => run('xlsx')}>
        {icon('xlsx', FileSpreadsheet)} Excel
      </Button>
      <Button variant="outline" size="sm" disabled={off} onClick={() => run('csv')}>
        {icon('csv', FileDown)} CSV
      </Button>
    </div>
  )
}
