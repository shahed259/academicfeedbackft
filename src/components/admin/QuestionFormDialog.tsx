import { useEffect, useMemo } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowDown, ArrowUp, Loader2, Plus, X } from 'lucide-react'
import { z } from 'zod'
import type { FormQuestion, QuestionScope } from '@/types'
import { questionInputSchema } from '@/schemas/admin'
import { CORE_KEYS, QUESTION_TYPES } from '@/lib/core/constants'
import { keyify } from '@/lib/core/strings'
import { SelectFilter } from './FilterControls'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

// The form edits options as objects (useFieldArray needs objects) and the condition as flat fields.
const formSchema = z.object({
  key: z.string(),
  label: z.string(),
  help_text: z.string(),
  placeholder: z.string(),
  type: z.enum(['rating', 'single_select', 'multi_select', 'text', 'textarea']),
  required: z.boolean(),
  active: z.boolean(),
  validation: z.enum(['none', 'bd_mobile', 'phone_or_text', 'facebook', 'email']),
  options: z.array(z.object({ value: z.string() })),
  cond_key: z.string(),
  cond_op: z.enum(['lte', 'lt', 'gte', 'gt', 'eq', 'neq', 'includes', 'answered']),
  cond_value: z.string(),
})
type FormValues = z.infer<typeof formSchema>

const OPERATORS = [
  { value: 'lte', label: '≤ (at most)' },
  { value: 'lt', label: '< (less than)' },
  { value: 'gte', label: '≥ (at least)' },
  { value: 'gt', label: '> (more than)' },
  { value: 'eq', label: '= (equals)' },
  { value: 'neq', label: '≠ (not equal)' },
  { value: 'includes', label: 'includes option' },
  { value: 'answered', label: 'is answered' },
]

const VALIDATIONS = [
  { value: 'none', label: 'None' },
  { value: 'bd_mobile', label: 'Bangladesh mobile (01XXXXXXXXX)' },
  { value: 'phone_or_text', label: 'Phone number or ID' },
  { value: 'facebook', label: 'Facebook profile link / ID' },
  { value: 'email', label: 'Email' },
]

function toForm(q: FormQuestion | undefined): FormValues {
  return {
    key: q?.key ?? '',
    label: q?.label ?? '',
    help_text: q?.help_text ?? '',
    placeholder: q?.placeholder ?? '',
    type: q?.type ?? 'rating',
    required: q?.required ?? true,
    active: q?.active ?? true,
    validation: q?.validation ?? 'none',
    options: (q?.options ?? []).map((value) => ({ value })),
    cond_key: q?.condition?.key ?? '',
    cond_op: q?.condition?.operator ?? 'lte',
    cond_value: q?.condition?.value !== undefined ? String(q.condition.value) : '',
  }
}

export function QuestionFormDialog({
  open,
  onOpenChange,
  scope,
  question,
  siblings,
  pending,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  scope: QuestionScope
  question?: FormQuestion
  siblings: FormQuestion[]
  pending: boolean
  onSubmit: (data: z.output<typeof questionInputSchema>) => void
}) {
  const defaults = useMemo(() => toForm(question), [question])
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: defaults })
  const options = useFieldArray({ control: form.control, name: 'options' })
  useEffect(() => {
    if (open) form.reset(defaults)
  }, [open, defaults, form])

  const locked = question?.locked ?? false
  const type = form.watch('type')
  const label = form.watch('label')
  const condKey = form.watch('cond_key')
  const condOp = form.watch('cond_op')
  const isSelect = type === 'single_select' || type === 'multi_select'
  const isBatch = question?.key === CORE_KEYS.batch
  const others = siblings.filter((s) => s.question_id !== question?.question_id)
  const condTarget = others.find((s) => s.key === condKey)

  const submit = form.handleSubmit((v) => {
    const payload = {
      key: v.key || keyify(v.label),
      label: v.label,
      help_text: v.help_text,
      placeholder: v.placeholder,
      type: v.type,
      scope,
      required: v.required,
      active: v.active,
      validation: v.type === 'text' ? v.validation : 'none',
      options: isSelect && !isBatch ? v.options.map((o) => o.value.trim()).filter(Boolean) : [],
      condition: v.cond_key
        ? {
            key: v.cond_key,
            operator: v.cond_op,
            value: v.cond_op === 'answered' ? undefined : v.cond_value !== '' && !Number.isNaN(Number(v.cond_value)) ? Number(v.cond_value) : v.cond_value,
          }
        : null,
    }
    const parsed = questionInputSchema.safeParse(payload)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? 'label') as keyof FormValues
        form.setError(field === ('condition' as keyof FormValues) ? 'cond_key' : field, { message: issue.message })
      }
      return
    }
    onSubmit(parsed.data)
  })

  const err = form.formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{question ? 'Edit question' : 'Add question'}</DialogTitle>
          <DialogDescription>
            {locked ? 'Core question: the key and type are fixed so reports keep working. Label, help text and options can be edited.' : 'Answers are saved in a column named after the key.'}
          </DialogDescription>
        </DialogHeader>
        <form id="question-form" className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="q-label">Question label (Bengali / English)</Label>
            <Textarea id="q-label" rows={2} className="min-h-0" aria-invalid={!!err.label} {...form.register('label')} />
            {err.label && <p className="text-sm text-destructive">{err.label.message}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-key">Key</Label>
              <Input id="q-key" disabled={locked} placeholder={label ? keyify(label) : 'e.g. lab_quality'} aria-invalid={!!err.key} {...form.register('key')} />
              {err.key ? (
                <p className="text-sm text-destructive">{err.key.message}</p>
              ) : (
                question && !locked && <p className="text-xs text-muted-foreground">Changing the key starts a new column; old answers stay under the old key.</p>
              )}
            </div>
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <div className={locked ? 'pointer-events-none opacity-60' : undefined}>
                  <SelectFilter id="q-type" label="Type" value={field.value} onChange={(v) => v && field.onChange(v)} options={QUESTION_TYPES} className="w-full" />
                </div>
              )}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-help">Help text</Label>
              <Input id="q-help" {...form.register('help_text')} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="q-ph">Placeholder</Label>
              <Input id="q-ph" {...form.register('placeholder')} />
            </div>
          </div>
          {type === 'text' && !locked && (
            <Controller
              control={form.control}
              name="validation"
              render={({ field }) => (
                <SelectFilter id="q-val" label="Validation" value={field.value} onChange={(v) => v && field.onChange(v)} options={VALIDATIONS} className="w-full" />
              )}
            />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {(['required', 'active'] as const).map((name) => (
              <Controller
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <label className="flex items-center justify-between rounded-lg border p-3 text-sm font-medium capitalize">
                    {name}
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </label>
                )}
              />
            ))}
          </div>

          {isSelect && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold">Choice options</legend>
              {isBatch ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Options come from the enabled batches (Admin › Batches).</p>
              ) : (
                <>
                  {options.fields.map((f, i) => (
                    <div key={f.id} className="flex items-center gap-1.5">
                      <Input aria-label={`Option ${i + 1}`} {...form.register(`options.${i}.value`)} />
                      <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => options.move(i, i - 1)} aria-label="Move up">
                        <ArrowUp />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" disabled={i === options.fields.length - 1} onClick={() => options.move(i, i + 1)} aria-label="Move down">
                        <ArrowDown />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" onClick={() => options.remove(i)} aria-label="Remove option">
                        <X />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => options.append({ value: '' })}>
                    <Plus /> Add option
                  </Button>
                  {err.options && <p className="text-sm text-destructive">{err.options.message ?? 'Check the options'}</p>}
                </>
              )}
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-semibold">Conditional logic (optional)</legend>
            <p className="text-xs text-muted-foreground">Show this question only when another question in this section matches — e.g. overall rating ≤ 3.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Controller
                control={form.control}
                name="cond_key"
                render={({ field }) => (
                  <SelectFilter
                    id="c-key"
                    label="When question"
                    allLabel="Always show"
                    value={field.value || undefined}
                    onChange={(v) => field.onChange(v ?? '')}
                    options={others.map((s) => ({ value: s.key, label: s.label.length > 40 ? `${s.label.slice(0, 38)}…` : s.label }))}
                    className="w-full"
                  />
                )}
              />
              {condKey && (
                <>
                  <Controller
                    control={form.control}
                    name="cond_op"
                    render={({ field }) => (
                      <SelectFilter id="c-op" label="Operator" value={field.value} onChange={(v) => v && field.onChange(v)} options={OPERATORS} className="w-full" />
                    )}
                  />
                  {condOp !== 'answered' &&
                    (condTarget && condTarget.options.length > 0 ? (
                      <Controller
                        control={form.control}
                        name="cond_value"
                        render={({ field }) => (
                          <SelectFilter
                            id="c-val"
                            label="Value"
                            value={field.value || undefined}
                            onChange={(v) => field.onChange(v ?? '')}
                            options={condTarget.options.map((o) => ({ value: o, label: o }))}
                            className="w-full"
                          />
                        )}
                      />
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="c-value" className="text-xs text-muted-foreground">
                          Value
                        </Label>
                        <Input id="c-value" className="h-10" {...form.register('cond_value')} />
                      </div>
                    ))}
                </>
              )}
            </div>
            {err.cond_key && <p className="text-sm text-destructive">{err.cond_key.message}</p>}
          </fieldset>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="question-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Save question
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
