import { useState } from 'react'
import { ArrowDown, ArrowUp, GitBranch, Lock, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { FormQuestion, QuestionScope } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { QuestionFormDialog } from '@/components/admin/QuestionFormDialog'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { QUESTION_SCOPES, QUESTION_TYPES } from '@/lib/core/constants'
import { adminApi } from '@/services/adminApi'

export default function QuestionsPage() {
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const [scope, setScope] = useState<QuestionScope>('course')
  const [dialog, setDialog] = useState<{ question?: FormQuestion } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<FormQuestion | null>(null)
  const mutate = useAdminMutation((input: Parameters<typeof adminApi.question>[0]) => adminApi.question(input), {
    success: (r, v) =>
      v.action === 'reorder' || v.action === 'patch'
        ? null
        : v.action === 'restore_defaults'
          ? `${r.restored ?? 0} default question(s) restored`
          : v.action === 'delete'
            ? 'Question deleted'
            : 'Question saved',
    onSuccess: () => setDialog(null),
  })

  if (isLoading) return <LoadingBlock rows={6} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />
  const inScope = (s: QuestionScope) => config.questions.filter((q) => q.scope === s).sort((a, b) => a.order - b.order)
  const typeLabel = (t: string) => QUESTION_TYPES.find((x) => x.value === t)?.label ?? t

  const move = (list: FormQuestion[], i: number, d: number) => {
    const ids = list.map((q) => q.question_id)
    const [x] = ids.splice(i, 1)
    ids.splice(i + d, 0, x)
    mutate.mutate({ action: 'reorder', scope, ids })
  }

  return (
    <div>
      <PageHeader
        title="Questions"
        description="Edit, reorder, add or deactivate questions. Changes appear on the student form within seconds — no code changes needed."
        actions={
          <>
            <Button variant="outline" onClick={() => mutate.mutate({ action: 'restore_defaults', scope })}>
              <RotateCcw /> Restore missing defaults
            </Button>
            <Button onClick={() => setDialog({})}>
              <Plus /> Add question
            </Button>
          </>
        }
      />
      <Tabs value={scope} onValueChange={(v) => setScope(v as QuestionScope)}>
        <TabsList>
          {QUESTION_SCOPES.map((s) => (
            <TabsTrigger key={s.value} value={s.value}>
              {s.label} <span className="text-xs text-muted-foreground">({inScope(s.value).length})</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {QUESTION_SCOPES.map((s) => {
          const list = inScope(s.value)
          return (
            <TabsContent key={s.value} value={s.value} className="flex flex-col gap-2.5">
              {s.value === 'teacher' && <p className="text-sm text-muted-foreground">Asked once for every teacher assigned to each selected course.</p>}
              {s.value === 'course' && <p className="text-sm text-muted-foreground">Asked once per selected course. The comment question is always shown last.</p>}
              {list.map((q, i) => (
                <Card key={q.question_id} className={`py-3.5 ${q.active ? '' : 'opacity-60'}`}>
                  <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(list, i, -1)} aria-label="Move up">
                        <ArrowUp />
                      </Button>
                      <Button variant="ghost" size="icon-sm" disabled={i === list.length - 1} onClick={() => move(list, i, 1)} aria-label="Move down">
                        <ArrowDown />
                      </Button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug font-medium">{q.label}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">{typeLabel(q.type)}</Badge>
                        <span className="font-mono text-xs text-muted-foreground">{q.key}</span>
                        {q.locked && (
                          <Badge variant="muted">
                            <Lock /> Core
                          </Badge>
                        )}
                        {q.condition && (
                          <Badge variant="brand">
                            <GitBranch /> if {q.condition.key} {q.condition.operator} {q.condition.value ?? ''}
                          </Badge>
                        )}
                        {q.options.length > 0 && <span className="text-xs text-muted-foreground">{q.options.length} options</span>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Switch
                          checked={q.required}
                          onCheckedChange={(v) => mutate.mutate({ action: 'patch', question_id: q.question_id, data: { required: v } })}
                          aria-label="Required"
                        />
                        Required
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Switch
                          checked={q.active}
                          onCheckedChange={(v) => mutate.mutate({ action: 'patch', question_id: q.question_id, data: { active: v } })}
                          aria-label="Active"
                        />
                        Active
                      </label>
                      <Button variant="outline" size="sm" onClick={() => setDialog({ question: q })}>
                        <Pencil /> Edit
                      </Button>
                      {!q.locked && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setConfirmDelete(q)} aria-label={`Delete ${q.key}`}>
                          <Trash2 className="text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </TabsContent>
          )
        })}
      </Tabs>

      {dialog && (
        <QuestionFormDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          scope={dialog.question?.scope ?? scope}
          question={dialog.question}
          siblings={inScope(dialog.question?.scope ?? scope)}
          pending={mutate.isPending}
          onSubmit={(data) =>
            mutate.mutate(dialog.question ? { action: 'update', question_id: dialog.question.question_id, data } : { action: 'create', data })
          }
        />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title="Delete this question?"
        description="Students will no longer see it. Answers already collected stay in Google Sheets under the same column."
        confirmLabel="Delete"
        destructive
        onConfirm={() => confirmDelete && mutate.mutate({ action: 'delete', question_id: confirmDelete.question_id })}
      />
    </div>
  )
}
