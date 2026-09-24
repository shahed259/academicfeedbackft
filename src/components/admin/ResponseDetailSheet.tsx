import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Ban, ExternalLink, Loader2, RotateCcw, Save } from 'lucide-react'
import type { AdminConfig, ResponseListItem } from '@/types'
import { LoadingBlock, RatingValue } from './common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useAdminMutation } from '@/hooks/useAdmin'
import { CORE_KEYS } from '@/lib/core/constants'
import { formatDateTime } from '@/lib/core/dates'
import { formatAnswer } from '@/lib/core/questions'
import { adminApi } from '@/services/adminApi'

export function ResponseDetailSheet({ config, item, onOpenChange }: { config: AdminConfig; item: ResponseListItem | null; onOpenChange: (o: boolean) => void }) {
  const uuid = item?.submission.student_uuid ?? ''
  const detail = useQuery({ queryKey: ['admin', 'student', uuid], queryFn: () => adminApi.student(uuid), enabled: !!uuid })
  const [note, setNote] = useState<string | null>(null)
  const act = useAdminMutation(
    (v: { action: 'void' | 'restore' | 'note'; note?: string }) => adminApi.responseAction(v.action, item!.submission.submission_id, v.note),
    { success: (_r, v) => (v.action === 'void' ? 'Excluded from reports' : v.action === 'restore' ? 'Restored' : 'Note saved') },
  )
  if (!item) return <Sheet open={false} onOpenChange={onOpenChange} />
  const sid = item.submission.submission_id
  const d = detail.data
  const qs = (scope: string) => config.questions.filter((q) => q.scope === scope).sort((a, b) => a.order - b.order)

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent className="gap-0">
        <SheetHeader>
          <SheetTitle>{item.student?.name ?? 'Response'}</SheetTitle>
          <SheetDescription>
            {formatDateTime(item.submission.submitted_at)} · <span className="font-mono">{sid.slice(0, 8)}</span>
          </SheetDescription>
          <div className="flex flex-wrap gap-2 pt-2">
            <Badge variant={item.submission.status === 'submitted' ? 'success' : item.submission.status === 'reset' ? 'warning' : 'muted'}>
              {item.submission.status === 'void' ? 'excluded' : item.submission.status}
            </Badge>
            {item.student && (
              <Button asChild variant="link" size="sm" className="h-auto p-0">
                <Link to={`/admin/students/${item.student.student_uuid}`}>
                  Student profile <ExternalLink />
                </Link>
              </Button>
            )}
          </div>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-5 pb-6">
          {detail.isLoading && <LoadingBlock rows={3} />}
          {d &&
            d.course_responses
              .filter((c) => c.submission_id === sid)
              .map((c) => (
                <section key={c.course_id} className="rounded-lg border p-3">
                  <p className="mb-2 flex items-center gap-2 font-semibold">
                    {c.course_name} <RatingValue value={c.answers[CORE_KEYS.courseOverall] as number | undefined} />
                  </p>
                  <ul className="flex flex-col gap-1 text-sm">
                    {qs('course')
                      .filter((q) => c.answers[q.key] !== undefined)
                      .map((q) => (
                        <li key={q.key} className="flex justify-between gap-3">
                          <span className="text-muted-foreground">{q.label}</span>
                          <span className="shrink-0 text-right font-medium">{formatAnswer(c.answers[q.key])}</span>
                        </li>
                      ))}
                  </ul>
                  {d.teacher_responses
                    .filter((t) => t.submission_id === sid && t.course_id === c.course_id)
                    .map((t) => (
                      <div key={t.teacher_id} className="mt-2 rounded-md bg-muted/60 p-2 text-sm">
                        <p className="font-medium">{t.teacher_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {qs('teacher')
                            .filter((q) => t.answers[q.key] !== undefined)
                            .map((q) => `${q.key}: ${formatAnswer(t.answers[q.key])}`)
                            .join(' · ')}
                        </p>
                      </div>
                    ))}
                  {d.comments
                    .filter((x) => x.submission_id === sid && x.course_id === c.course_id)
                    .map((x) => (
                      <p key={x.comment_id} className="mt-2 rounded-md bg-accent/60 p-2 text-sm whitespace-pre-line">
                        💬 {x.comment}
                      </p>
                    ))}
                </section>
              ))}
          {d?.overall
            .filter((o) => o.submission_id === sid)
            .map((o) => (
              <section key={o.submission_id} className="rounded-lg border p-3 text-sm">
                <p className="mb-2 font-semibold">Overall</p>
                {qs('overall')
                  .filter((q) => o.answers[q.key] !== undefined)
                  .map((q) => (
                    <p key={q.key}>
                      <span className="text-muted-foreground">{q.label}: </span>
                      <span className="font-medium whitespace-pre-line">{formatAnswer(o.answers[q.key])}</span>
                    </p>
                  ))}
              </section>
            ))}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="admin-note">Admin note</Label>
            <Textarea id="admin-note" rows={2} value={note ?? item.submission.admin_notes_optional} onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="outline" className="w-fit" disabled={note === null || act.isPending} onClick={() => act.mutate({ action: 'note', note: note ?? '' })}>
              <Save /> Save note
            </Button>
          </div>
          {item.submission.status === 'void' ? (
            <Button variant="outline" disabled={act.isPending} onClick={() => act.mutate({ action: 'restore' })}>
              {act.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />} Include in reports again
            </Button>
          ) : (
            <Button variant="outline" disabled={act.isPending} onClick={() => act.mutate({ action: 'void' })}>
              {act.isPending ? <Loader2 className="animate-spin" /> : <Ban />} Exclude from reports (spam / test)
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
