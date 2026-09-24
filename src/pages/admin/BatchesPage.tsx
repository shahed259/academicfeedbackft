import { useState } from 'react'
import { ArrowDown, ArrowUp, Copy, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Batch } from '@/types'
import { ConfirmDialog } from '@/components/admin/ConfirmDialog'
import { SelectFilter } from '@/components/admin/FilterControls'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { adminApi } from '@/services/adminApi'

export default function BatchesPage() {
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const [edit, setEdit] = useState<{ batch?: Batch } | null>(null)
  const [name, setName] = useState('')
  const [active, setActive] = useState(true)
  const [copyFrom, setCopyFrom] = useState<string | undefined>()
  const [copyOpen, setCopyOpen] = useState(false)
  const [source, setSource] = useState<string | undefined>()
  const [target, setTarget] = useState<string | undefined>()
  const [confirmDelete, setConfirmDelete] = useState<Batch | null>(null)

  const mutate = useAdminMutation((input: Parameters<typeof adminApi.batch>[0]) => adminApi.batch(input), {
    success: (r, v) =>
      v.action === 'copy_setup'
        ? `Configuration copied (${r.copied_assignments ?? 0} teacher assignments added)`
        : v.action === 'create'
          ? 'Batch added'
          : v.action === 'delete'
            ? 'Batch deleted'
            : v.action === 'reorder'
              ? null
              : 'Saved',
    onSuccess: () => {
      setEdit(null)
      setCopyOpen(false)
    },
  })

  if (isLoading) return <LoadingBlock rows={3} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />
  const batches = config.batches
  const options = batches.map((b) => ({ value: b.batch_id, label: b.batch_name }))
  const coursesIn = (id: string) => config.courses.filter((c) => c.batches.includes(id)).length

  const openEdit = (batch?: Batch) => {
    setName(batch?.batch_name ?? '')
    setActive(batch?.active ?? true)
    setCopyFrom(batch ? undefined : batches[batches.length - 1]?.batch_id)
    setEdit({ batch })
  }
  const move = (i: number, d: number) => {
    const ids = batches.map((b) => b.batch_id)
    const [x] = ids.splice(i, 1)
    ids.splice(i + d, 0, x)
    mutate.mutate({ action: 'reorder', ids })
  }

  return (
    <div>
      <PageHeader
        title="Batches"
        description="Add future batches (e.g. SSC 2029) and copy the course & teacher setup from an existing batch."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setSource(batches[0]?.batch_id)
                setTarget(batches[1]?.batch_id)
                setCopyOpen(true)
              }}
              disabled={batches.length < 2}
            >
              <Copy /> Copy course setup
            </Button>
            <Button onClick={() => openEdit()}>
              <Plus /> Add batch
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-3">
        {batches.map((b, i) => (
          <Card key={b.batch_id} className="py-4">
            <div className="flex flex-wrap items-center gap-3 px-4">
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${b.batch_name} up`}>
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={i === batches.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${b.batch_name} down`}>
                  <ArrowDown />
                </Button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{b.batch_name}</p>
                <p className="text-xs text-muted-foreground">
                  ID {b.batch_id} · {coursesIn(b.batch_id)} courses
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={b.active}
                  onCheckedChange={(v) => mutate.mutate({ action: 'update', batch_id: b.batch_id, data: { batch_name: b.batch_name, active: v } })}
                  aria-label={`${b.batch_name} enabled`}
                />
                {b.active ? <Badge variant="success">Enabled</Badge> : <Badge variant="muted">Disabled</Badge>}
              </label>
              <Button variant="outline" size="sm" onClick={() => openEdit(b)}>
                <Pencil /> Rename
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setConfirmDelete(b)} aria-label={`Delete ${b.batch_name}`}>
                <Trash2 className="text-destructive" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.batch ? 'Edit batch' : 'Add batch'}</DialogTitle>
            <DialogDescription>Batches appear in the student form's Batch question when enabled.</DialogDescription>
          </DialogHeader>
          <form
            id="batch-form"
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              if (edit?.batch) mutate.mutate({ action: 'update', batch_id: edit.batch.batch_id, data: { batch_name: name.trim(), active } })
              else mutate.mutate({ action: 'create', data: { batch_name: name.trim(), active }, copy_from: copyFrom })
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="batch-name">Batch name</Label>
              <Input id="batch-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. SSC 2029" required />
            </div>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm font-medium">
              Enabled
              <Switch checked={active} onCheckedChange={setActive} />
            </label>
            {!edit?.batch && (
              <SelectFilter
                id="copy-from"
                label="Copy course & teacher setup from"
                allLabel="Don't copy (start empty)"
                value={copyFrom}
                onChange={setCopyFrom}
                options={options}
                className="w-full"
              />
            )}
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button type="submit" form="batch-form" disabled={mutate.isPending || !name.trim()}>
              {mutate.isPending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy course setup</DialogTitle>
            <DialogDescription>
              Every course offered to the source batch is also offered to the target batch, with the same teachers. Existing assignments are kept (nothing is
              removed).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectFilter id="src" label="From (source)" value={source} onChange={setSource} options={options} className="w-full" />
            <SelectFilter id="dst" label="To (target)" value={target} onChange={setTarget} options={options} className="w-full" />
          </div>
          {source && target && source === target && <p className="text-sm text-destructive">Choose two different batches.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopyOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!source || !target || source === target || mutate.isPending}
              onClick={() => source && target && mutate.mutate({ action: 'copy_setup', source_batch_id: source, target_batch_id: target })}
            >
              {mutate.isPending && <Loader2 className="animate-spin" />} Duplicate configuration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={`Delete ${confirmDelete?.batch_name}?`}
        description="Only batches without any responses can be deleted. Batches with responses should be disabled instead so reports stay complete."
        confirmLabel="Delete batch"
        destructive
        onConfirm={() => confirmDelete && mutate.mutate({ action: 'delete', batch_id: confirmDelete.batch_id })}
      />
    </div>
  )
}
