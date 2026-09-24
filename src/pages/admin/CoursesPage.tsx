import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Copy,
  CopyPlus,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  MessageSquareText,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import type { CourseSheetResult, CourseWithTeachers } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { CourseFormDialog, type CourseFormSubmit } from '@/components/admin/CourseFormDialog'
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { absoluteUrl, copyToClipboard } from '@/lib/utils'
import { adminApi } from '@/services/adminApi'

interface CreatedInfo {
  course_name: string
  slug: string
  sheet: CourseSheetResult | null | undefined
}

export default function CoursesPage() {
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<{ mode: 'create' } | { mode: 'edit'; course: CourseWithTeachers } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<CourseWithTeachers | null>(null)
  const [created, setCreated] = useState<CreatedInfo | null>(null)

  const save = useAdminMutation(
    ({ submit, course }: { submit: CourseFormSubmit; course?: CourseWithTeachers }) =>
      course
        ? adminApi.course({ action: 'update', course_id: course.course_id, data: submit.data })
        : adminApi.course({ action: 'create', data: submit.data, create_sheet: submit.createSheet }),
    {
      success: (_r, v) => (v.course ? 'Course updated' : null),
      onSuccess: (r, v) => {
        setDialog(null)
        if (!v.course && r.course) setCreated({ course_name: r.course.course_name, slug: r.course.custom_form_slug, sheet: r.sheet })
      },
    },
  )
  const action = useAdminMutation(
    (input: Parameters<typeof adminApi.course>[0]) => adminApi.course(input),
    {
      success: (_r, v) =>
        v.action === 'duplicate' ? 'Course duplicated (inactive until you enable it)' : v.action === 'delete' ? 'Course deleted' : v.action === 'reorder' ? null : 'Saved',
    },
  )
  const createSheet = useAdminMutation((courseId: string) => adminApi.createCourseSheet(courseId), {
    success: (r) => (r.ok ? `${r.course_name}: ${r.message}` : null),
    onSuccess: (r) => {
      if (!r.ok) toast.error(`${r.course_name}: ${r.message}`)
    },
  })

  if (isLoading) return <LoadingBlock rows={6} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />

  const courses = config.courses
  const teacherName = (id: string) => config.teachers.find((t) => t.teacher_id === id)?.name ?? id
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id

  const move = (index: number, delta: number) => {
    const ids = courses.map((c) => c.course_id)
    const [item] = ids.splice(index, 1)
    ids.splice(index + delta, 0, item)
    action.mutate({ action: 'reorder', ids })
  }

  const copyLink = async (slug: string) => {
    const ok = await copyToClipboard(absoluteUrl(`/f/${slug}`))
    if (ok) toast.success('Feedback link copied')
    else toast.error('Could not copy')
  }

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Add courses, assign teachers per batch and share direct feedback links."
        actions={
          <Button onClick={() => setDialog({ mode: 'create' })}>
            <Plus /> Create Course &amp; Feedback Form
          </Button>
        }
      />

      {courses.length === 0 ? (
        <EmptyState title="No courses yet" description="Create your first course to start collecting feedback." />
      ) : (
        <div className="flex flex-col gap-3">
          {courses.map((course, i) => (
            <Card key={course.course_id} className="gap-3 py-4">
              <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 gap-1 sm:flex-col" aria-label="Reorder">
                  <Button variant="ghost" size="icon-sm" disabled={i === 0 || action.isPending} onClick={() => move(i, -1)} aria-label={`Move ${course.course_name} up`}>
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={i === courses.length - 1 || action.isPending}
                    onClick={() => move(i, 1)}
                    aria-label={`Move ${course.course_name} down`}
                  >
                    <ArrowDown />
                  </Button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/admin/courses/${course.course_id}`} className="text-base font-semibold hover:text-primary hover:underline">
                      {course.course_name}
                    </Link>
                    {course.short_name && course.short_name !== course.course_name && <Badge variant="muted">{course.short_name}</Badge>}
                    {course.active ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Disabled</Badge>}
                    {!course.form_enabled && <Badge variant="warning">Direct form closed</Badge>}
                    {course.sheet_id && (
                      <Badge variant="secondary">
                        <FileSpreadsheet /> Sheet
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {course.teacher_ids.length ? course.teacher_ids.map(teacherName).join(', ') : 'No teachers assigned'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {course.batches.map((b) => (
                      <Badge key={b} variant="outline">
                        {batchName(b)}
                      </Badge>
                    ))}
                    <span className="font-mono text-xs text-muted-foreground">/f/{course.custom_form_slug}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => copyLink(course.custom_form_slug)}>
                    <Link2 /> Copy link
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setDialog({ mode: 'edit', course })}>
                    <Pencil /> Edit
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`More actions for ${course.course_name}`}>
                        <MoreVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => window.open(`/f/${course.custom_form_slug}`, '_blank', 'noopener')}>
                        <ExternalLink /> Open form
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/admin/responses?course_id=${course.course_id}`)}>
                        <MessageSquareText /> View responses
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/admin/reports?tab=course&course_id=${course.course_id}`)}>
                        <BarChart3 /> Generate report
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/admin/courses/${course.course_id}`)}>
                        <BarChart3 /> Analytics
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={createSheet.isPending} onSelect={() => createSheet.mutate(course.course_id)}>
                        <FileSpreadsheet /> {course.sheet_id ? 'Check sheet' : 'Create sheet'}
                      </DropdownMenuItem>
                      {course.sheet_url && (
                        <DropdownMenuItem onSelect={() => window.open(course.sheet_url, '_blank', 'noopener')}>
                          <ExternalLink /> Open sheet
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => action.mutate({ action: 'patch', course_id: course.course_id, data: { active: !course.active } })}>
                        <Power /> {course.active ? 'Disable course' : 'Enable course'}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => action.mutate({ action: 'patch', course_id: course.course_id, data: { form_enabled: !course.form_enabled } })}
                      >
                        <Link2 /> {course.form_enabled ? 'Disable direct form' : 'Enable direct form'}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => action.mutate({ action: 'duplicate', course_id: course.course_id })}>
                        <CopyPlus /> Duplicate course
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(course)}>
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {dialog && (
        <CourseFormDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          config={config}
          course={dialog.mode === 'edit' ? dialog.course : undefined}
          pending={save.isPending}
          onSubmit={(submit) => save.mutate({ submit, course: dialog.mode === 'edit' ? dialog.course : undefined })}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.course_name}?`}
        description={
          <>
            The course, its form link and teacher assignments will be removed. <strong>Existing responses stay in Google Sheets</strong> and
            remain in historical exports. To pause a course temporarily, disable it instead.
          </>
        }
        confirmLabel="Delete course"
        destructive
        onConfirm={() => confirmDelete && action.mutate({ action: 'delete', course_id: confirmDelete.course_id })}
      />

      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{created?.course_name} is ready</DialogTitle>
            <DialogDescription>Everything needed to collect and report feedback was set up.</DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-2 text-sm">
            {[
              'Course configuration created',
              `Unique form link: /f/${created?.slug}`,
              'Selected teachers linked',
              'Form route enabled',
              'Analytics enabled',
              'Report template enabled',
              created?.sheet
                ? created.sheet.ok
                  ? 'Separate Google Sheet created'
                  : `Sheet mapping prepared (separate sheet failed: ${created.sheet.message})`
                : 'Sheet mapping prepared (responses go to the master spreadsheet)',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> {line}
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => created && window.open(`/f/${created.slug}`, '_blank', 'noopener')}>
              <ExternalLink /> Open form
            </Button>
            <Button onClick={() => created && copyLink(created.slug)}>
              <Copy /> Copy link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
