import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import type { AdminConfig, CourseWithTeachers } from '@/types'
import { courseInputSchema } from '@/schemas/admin'
import { slugify } from '@/lib/core/strings'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'

const formSchema = courseInputSchema.extend({ create_sheet: z.boolean().default(false) })
type Values = z.input<typeof formSchema>
type Output = z.output<typeof courseInputSchema>

export interface CourseFormSubmit {
  data: Output
  createSheet: boolean
}

function toValues(config: AdminConfig, course?: CourseWithTeachers): z.input<typeof courseInputSchema> {
  if (!course) {
    const batches = config.batches.filter((b) => b.active).map((b) => b.batch_id)
    return {
      course_name: '',
      short_name: '',
      custom_form_slug: '',
      active: true,
      form_enabled: true,
      allow_other_courses: false,
      batches,
      teachers_by_batch: Object.fromEntries(batches.map((b) => [b, []])),
    }
  }
  const byBatch: Record<string, string[]> = {}
  for (const b of course.batches) byBatch[b] = []
  for (const a of config.assignments) {
    if (a.course_id === course.course_id && a.active && byBatch[a.batch_id]) byBatch[a.batch_id].push(a.teacher_id)
  }
  return {
    course_name: course.course_name,
    short_name: course.short_name,
    custom_form_slug: course.custom_form_slug,
    active: course.active,
    form_enabled: course.form_enabled,
    allow_other_courses: course.allow_other_courses,
    batches: course.batches,
    teachers_by_batch: byBatch,
  }
}

export function CourseFormDialog({
  open,
  onOpenChange,
  config,
  course,
  pending,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  config: AdminConfig
  course?: CourseWithTeachers
  pending: boolean
  onSubmit: (v: CourseFormSubmit) => void
}) {
  const isEdit = Boolean(course)
  const defaults = useMemo(() => toValues(config, course), [config, course])
  const form = useForm<Values, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { ...defaults, create_sheet: false },
  })

  useEffect(() => {
    if (open) form.reset({ ...defaults, create_sheet: false })
  }, [open, defaults, form])

  const name = form.watch('course_name')
  const slug = form.watch('custom_form_slug')
  const batches = form.watch('batches') ?? []
  const matrix = form.watch('teachers_by_batch') ?? {}
  const effectiveSlug = slug || slugify(name || '', 'course')

  const setBatch = (batchId: string, on: boolean) => {
    const next = on ? [...batches, batchId] : batches.filter((b) => b !== batchId)
    form.setValue('batches', next, { shouldDirty: true })
    const m = { ...matrix }
    if (on) {
      // New batch starts with the same teachers as the first existing batch (mapping is usually identical).
      const template = batches[0] ? (m[batches[0]] ?? []) : []
      m[batchId] = [...template]
    } else delete m[batchId]
    form.setValue('teachers_by_batch', m, { shouldDirty: true })
  }

  const setTeacher = (teacherId: string, batchId: string, on: boolean) => {
    const current = matrix[batchId] ?? []
    const next = on ? [...new Set([...current, teacherId])] : current.filter((t) => t !== teacherId)
    form.setValue('teachers_by_batch', { ...matrix, [batchId]: next }, { shouldDirty: true })
  }

  const setTeacherAll = (teacherId: string, on: boolean) => {
    const m: Record<string, string[]> = { ...matrix }
    for (const b of batches) {
      const current = m[b] ?? []
      m[b] = on ? [...new Set([...current, teacherId])] : current.filter((t) => t !== teacherId)
    }
    form.setValue('teachers_by_batch', m, { shouldDirty: true })
  }

  const errors = form.formState.errors
  const teachers = config.teachers
  const batchName = (id: string) => config.batches.find((b) => b.batch_id === id)?.batch_name ?? id

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${course!.course_name}` : 'Create Course & Feedback Form'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Changes apply to the student form immediately (within a few seconds).'
              : 'Creates the course, its direct form link, teacher links, analytics and report template in one step.'}
          </DialogDescription>
        </DialogHeader>

        <form
          id="course-form"
          className="flex flex-col gap-5"
          onSubmit={form.handleSubmit(({ create_sheet, ...data }) => onSubmit({ data, createSheet: create_sheet }))}
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="course_name">Course name</Label>
              <Input id="course_name" placeholder="e.g. Bangladesh & Global Studies" aria-invalid={!!errors.course_name} {...form.register('course_name')} />
              {errors.course_name && <p className="text-sm text-destructive">{errors.course_name.message}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="short_name">Short name</Label>
              <Input id="short_name" placeholder="e.g. BGS" {...form.register('short_name')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slug">Form link</Label>
              <div className="flex items-center rounded-lg border border-input bg-muted/50 pl-3 text-sm text-muted-foreground focus-within:ring-[3px] focus-within:ring-ring/25">
                /f/
                <Input
                  id="slug"
                  className="border-0 bg-transparent pl-0.5 shadow-none focus-visible:ring-0"
                  placeholder={slugify(name || 'course', 'course')}
                  aria-invalid={!!errors.custom_form_slug}
                  {...form.register('custom_form_slug')}
                />
              </div>
              {errors.custom_form_slug ? (
                <p className="text-sm text-destructive">{errors.custom_form_slug.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Students open: /f/{effectiveSlug}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ['active', 'Active', 'Shown to students'],
                ['form_enabled', 'Direct form open', 'Link /f/… accepts feedback'],
                ['allow_other_courses', 'Allow other courses', 'On the direct form'],
              ] as const
            ).map(([key, label, hint]) => (
              <Controller
                key={key}
                control={form.control}
                name={key}
                render={({ field }) => (
                  <label className="flex items-start justify-between gap-3 rounded-lg border p-3">
                    <span>
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="block text-xs text-muted-foreground">{hint}</span>
                    </span>
                    <Switch checked={!!field.value} onCheckedChange={field.onChange} aria-label={label} />
                  </label>
                )}
              />
            ))}
          </div>

          <Separator />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">Batches</legend>
            <div className="flex flex-wrap gap-3">
              {config.batches.map((b) => (
                <label key={b.batch_id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <Checkbox checked={batches.includes(b.batch_id)} onCheckedChange={(v) => setBatch(b.batch_id, v === true)} />
                  {b.batch_name}
                  {!b.active && <span className="text-xs text-muted-foreground">(disabled)</span>}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Teachers</legend>
            <p className="text-xs text-muted-foreground">Tick the teachers for each batch. Students only rate teachers assigned to their batch.</p>
            {batches.length === 0 ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Select at least one batch first.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Teacher</th>
                      {batches.map((b) => (
                        <th key={b} className="px-3 py-2 text-center font-semibold whitespace-nowrap">
                          {batchName(b)}
                        </th>
                      ))}
                      <th className="px-3 py-2 text-center font-semibold">All</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teachers.map((t) => {
                      const all = batches.every((b) => (matrix[b] ?? []).includes(t.teacher_id))
                      return (
                        <tr key={t.teacher_id} className="border-t">
                          <td className="px-3 py-2 font-medium whitespace-nowrap">
                            {t.name}
                            {!t.active && <span className="ml-1 text-xs text-muted-foreground">(inactive)</span>}
                          </td>
                          {batches.map((b) => (
                            <td key={b} className="px-3 py-2 text-center">
                              <Checkbox
                                aria-label={`${t.name} — ${batchName(b)}`}
                                checked={(matrix[b] ?? []).includes(t.teacher_id)}
                                onCheckedChange={(v) => setTeacher(t.teacher_id, b, v === true)}
                              />
                            </td>
                          ))}
                          <td className="px-3 py-2 text-center">
                            <Checkbox aria-label={`${t.name} — all batches`} checked={all} onCheckedChange={(v) => setTeacherAll(t.teacher_id, v === true)} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </fieldset>

          {!isEdit && (
            <Controller
              control={form.control}
              name="create_sheet"
              render={({ field }) => (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={!!field.value} onCheckedChange={(v) => field.onChange(v === true)} />
                  Also create a separate Google Sheet for this course now
                </label>
              )}
            />
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="course-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {isEdit ? 'Save changes' : 'Create Course & Feedback Form'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
