import type { AdminConfig, ExportTable, ResponseListItem } from '@/types'
import { formatDateTime } from '@/lib/core/dates'

/** Full student-response export (contains personal data — admin use only). */
export function responsesToTable(items: ResponseListItem[], config: AdminConfig): ExportTable {
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id
  return {
    name: 'Student Responses',
    columns: [
      'Submission ID',
      'Submitted',
      'Status',
      'Name',
      'Batch',
      'School',
      'Mobile',
      'Website login number',
      'Courses',
      'Source',
      'Overall program rating',
      'Admin note',
    ],
    rows: items.map((i) => [
      i.submission.submission_id,
      formatDateTime(i.submission.submitted_at, config.settings.form.timezone),
      i.submission.status,
      i.student?.name ?? '',
      batchName(i.submission.batch_id),
      i.student?.school_name ?? '',
      i.student?.mobile_number ?? '',
      i.student?.website_login_number ?? '',
      i.course_names.join('; '),
      i.submission.source_form === 'direct' ? `direct (${i.submission.direct_course_id})` : 'master',
      i.overall_program_rating ?? '',
      i.submission.admin_notes_optional,
    ]),
  }
}
