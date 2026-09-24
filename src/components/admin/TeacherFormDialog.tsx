import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import type { z } from 'zod'
import type { AdminConfig, TeacherWithAssignments } from '@/types'
import { teacherInputSchema } from '@/schemas/admin'
import { TeacherAvatar } from '@/components/feedback/TeacherAvatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ImageUpload } from './ImageUpload'

type Values = z.input<typeof teacherInputSchema>
type Output = z.output<typeof teacherInputSchema>

function defaultsFor(config: AdminConfig, teacher?: TeacherWithAssignments): Values {
  const assignments: Record<string, string[]> = {}
  if (teacher) {
    for (const a of config.assignments) {
      if (a.teacher_id === teacher.teacher_id && a.active) assignments[a.course_id] = [...(assignments[a.course_id] ?? []), a.batch_id]
    }
  }
  return { name: teacher?.name ?? '', photo_url: teacher?.photo_url ?? '', active: teacher?.active ?? true, assignments }
}

export function TeacherFormDialog({
  open,
  onOpenChange,
  config,
  teacher,
  pending,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  config: AdminConfig
  teacher?: TeacherWithAssignments
  pending: boolean
  onSubmit: (data: Output) => void
}) {
  const defaults = useMemo(() => defaultsFor(config, teacher), [config, teacher])
  const form = useForm<Values, unknown, Output>({ resolver: zodResolver(teacherInputSchema), defaultValues: defaults })
  useEffect(() => {
    if (open) form.reset(defaults)
  }, [open, defaults, form])

  const name = form.watch('name')
  const assignments = form.watch('assignments') ?? {}
  const toggle = (courseId: string, batchId: string, on: boolean) => {
    const current = assignments[courseId] ?? []
    const next = on ? [...new Set([...current, batchId])] : current.filter((b) => b !== batchId)
    const all = { ...assignments, [courseId]: next }
    if (!next.length) delete all[courseId]
    form.setValue('assignments', all, { shouldDirty: true })
  }
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{teacher ? `Edit ${teacher.name}` : 'Add Teacher'}</DialogTitle>
          <DialogDescription>Assign the teacher to courses per batch. Students rate a teacher only inside assigned courses.</DialogDescription>
        </DialogHeader>
        <form id="teacher-form" className="flex flex-col gap-5" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="t-name">Name</Label>
            <Input id="t-name" placeholder="e.g. Fahad Sir" aria-invalid={!!form.formState.errors.name} {...form.register('name')} />
            {form.formState.errors.name && <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>}
          </div>
          <Controller
            control={form.control}
            name="photo_url"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <Label>Photo</Label>
                <ImageUpload
                  kind="teachers"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  preview={(url) => <TeacherAvatar name={name || '?'} photoUrl={url} className="size-14" />}
                />
                {fieldState.error && <p className="text-sm text-destructive">{fieldState.error.message}</p>}
              </div>
            )}
          />
          <Controller
            control={form.control}
            name="active"
            render={({ field }) => (
              <label className="flex items-center justify-between rounded-lg border p-3">
                <span>
                  <span className="block text-sm font-medium">Active</span>
                  <span className="block text-xs text-muted-foreground">Inactive teachers are hidden from the student form</span>
                </span>
                <Switch checked={!!field.value} onCheckedChange={field.onChange} aria-label="Active" />
              </label>
            )}
          />
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Courses &amp; batches</legend>
            <div className="flex flex-col divide-y rounded-lg border">
              {config.courses.map((c) => (
                <div key={c.course_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <span className="text-sm font-medium">{c.course_name}</span>
                  <div className="flex flex-wrap gap-3">
                    {c.batches.length === 0 && <span className="text-xs text-muted-foreground">No batches</span>}
                    {c.batches.map((b) => (
                      <label key={b} className="flex items-center gap-1.5 text-sm">
                        <Checkbox checked={(assignments[c.course_id] ?? []).includes(b)} onCheckedChange={(v) => toggle(c.course_id, b, v === true)} />
                        {batchName(b)}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="teacher-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {teacher ? 'Save changes' : 'Add teacher'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
