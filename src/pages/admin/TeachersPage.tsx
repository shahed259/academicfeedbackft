import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, BarChart3, MessageSquareText, MoreVertical, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import type { TeacherWithAssignments } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { TeacherFormDialog } from '@/components/admin/TeacherFormDialog'
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { TeacherAvatar } from '@/components/feedback/TeacherAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { adminApi } from '@/services/adminApi'

export default function TeachersPage() {
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<{ teacher?: TeacherWithAssignments } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<TeacherWithAssignments | null>(null)

  const save = useAdminMutation(
    (v: { data: Parameters<typeof adminApi.teacher>[0] }) => adminApi.teacher(v.data),
    { success: (_r, v) => (v.data.action === 'create' ? 'Teacher added' : v.data.action === 'reorder' ? null : 'Saved'), onSuccess: () => setDialog(null) },
  )

  if (isLoading) return <LoadingBlock rows={6} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />
  const teachers = config.teachers
  const courseName = (id: string) => config.courses.find((c) => c.course_id === id)?.short_name || id
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id

  const move = (i: number, delta: number) => {
    const ids = teachers.map((t) => t.teacher_id)
    const [x] = ids.splice(i, 1)
    ids.splice(i + delta, 0, x)
    save.mutate({ data: { action: 'reorder', ids } })
  }

  return (
    <div>
      <PageHeader
        title="Teachers"
        description="A teacher can teach several courses. Ratings are always stored per teacher per course."
        actions={
          <Button onClick={() => setDialog({})}>
            <Plus /> Add Teacher
          </Button>
        }
      />
      {teachers.length === 0 ? (
        <EmptyState title="No teachers yet" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {teachers.map((t, i) => (
            <Card key={t.teacher_id} className="gap-0 py-4">
              <div className="flex items-start gap-3 px-4">
                <TeacherAvatar name={t.name} photoUrl={t.photo_url} className="size-14 text-base" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/admin/teachers/${t.teacher_id}`} className="font-semibold hover:text-primary hover:underline">
                      {t.name}
                    </Link>
                    {t.active ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Inactive</Badge>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {t.assigned_courses.length ? (
                      t.assigned_courses.map((c) => (
                        <Badge key={c} variant="secondary">
                          {courseName(c)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-muted-foreground">Not assigned</span>
                    )}
                  </div>
                  {t.assigned_batches.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{t.assigned_batches.map(batchName).join(', ')}</p>}
                </div>
                <div className="flex items-center">
                  <Button variant="ghost" size="icon-sm" disabled={i === 0 || save.isPending} onClick={() => move(i, -1)} aria-label={`Move ${t.name} up`}>
                    <ArrowUp />
                  </Button>
                  <Button variant="ghost" size="icon-sm" disabled={i === teachers.length - 1 || save.isPending} onClick={() => move(i, 1)} aria-label={`Move ${t.name} down`}>
                    <ArrowDown />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${t.name}`}>
                        <MoreVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDialog({ teacher: t })}>
                        <Pencil /> Edit / assign / photo
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/admin/teachers/${t.teacher_id}`)}>
                        <BarChart3 /> Analytics &amp; feedback
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => navigate(`/admin/reports?tab=teacher&teacher_id=${t.teacher_id}`)}>
                        <MessageSquareText /> Generate report
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => save.mutate({ data: { action: 'patch', teacher_id: t.teacher_id, data: { active: !t.active } } })}>
                        <Power /> {t.active ? 'Set inactive' : 'Set active'}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(t)}>
                        <Trash2 /> Remove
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
        <TeacherFormDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          config={config}
          teacher={dialog.teacher}
          pending={save.isPending}
          onSubmit={(data) =>
            save.mutate({ data: dialog.teacher ? { action: 'update', teacher_id: dialog.teacher.teacher_id, data } : { action: 'create', data } })
          }
        />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Remove ${confirmDelete?.name}?`}
        description={
          <>
            The teacher and their course assignments are removed. <strong>Past ratings stay in Google Sheets.</strong> To hide temporarily, set the
            teacher inactive instead.
          </>
        }
        confirmLabel="Remove teacher"
        destructive
        onConfirm={() => confirmDelete && save.mutate({ data: { action: 'delete', teacher_id: confirmDelete.teacher_id } })}
      />
    </div>
  )
}
