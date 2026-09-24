import { useEffect, type ReactNode } from 'react'
import { Controller, useForm, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert, Loader2, PlugZap, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { z } from 'zod'
import { ImageUpload } from '@/components/admin/ImageUpload'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { adminKeys, useAdminConfig, useAdminMutation } from '@/hooks/useAdmin'
import { errorMessage } from '@/lib/api'
import { settingsSchema } from '@/schemas/admin'
import { adminApi } from '@/services/adminApi'

type Settings = z.infer<typeof settingsSchema>

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  const sheets = useQuery({ queryKey: adminKeys.sheets, queryFn: adminApi.sheets })
  const form = useForm<Settings>({ resolver: zodResolver(settingsSchema) })
  const save = useAdminMutation((s: Settings) => adminApi.saveSettings(s), { success: 'Settings saved' })
  const test = useMutation({
    mutationFn: () => adminApi.sheetAction({ action: 'test' }),
    onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
    onError: (e) => toast.error(errorMessage(e)),
  })

  useEffect(() => {
    if (config) form.reset(config.settings)
  }, [config, form])

  if (isLoading) return <LoadingBlock rows={6} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />

  const err = form.formState.errors
  const text = (name: Path<Settings>, label: string, opts: { area?: boolean; hint?: string } = {}) => {
    const fieldError = name.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown> | undefined)?.[k], err) as { message?: string } | undefined
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={name}>{label}</Label>
        {opts.area ? <Textarea id={name} rows={3} {...form.register(name)} /> : <Input id={name} {...form.register(name)} />}
        {fieldError?.message ? <p className="text-sm text-destructive">{fieldError.message}</p> : opts.hint && <p className="text-xs text-muted-foreground">{opts.hint}</p>}
      </div>
    )
  }
  const toggle = (name: Path<Settings>, label: string, hint?: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
          <span>
            <span className="block text-sm font-medium">{label}</span>
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
          </span>
          <Switch checked={!!field.value} onCheckedChange={field.onChange} aria-label={label} />
        </label>
      )}
    />
  )
  const status = sheets.data?.status

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
      <PageHeader
        title="Settings"
        description="Site text, form behaviour, Google connection and report defaults."
        actions={
          <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
            {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save settings
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="General" description="Shown on the student welcome and thank-you pages.">
          {text('general.siteTitle', 'Site title')}
          {text('general.formTitle', 'Form title')}
          <Controller
            control={form.control}
            name="general.logoUrl"
            render={({ field }) => (
              <div className="flex flex-col gap-1.5">
                <Label>Logo</Label>
                <ImageUpload
                  kind="logo"
                  value={field.value === '/logo/logo-256.webp' ? '' : field.value}
                  onChange={(url) => field.onChange(url || '/logo/logo-256.webp')}
                  preview={(url) => <img src={url || '/logo/logo-256.webp'} alt="Current logo" className="size-16 rounded-lg border object-contain p-1" />}
                />
                <p className="text-xs text-muted-foreground">Remove to use the official Fahad&apos;s Tutorial logo.</p>
              </div>
            )}
          />
          {text('general.introText', 'Feedback intro text', { area: true })}
          {text('general.thankYouText', 'Thank-you text', { area: true })}
          {text('general.estimatedTime', 'Estimated completion time')}
          {text('general.privacyNote', 'Privacy note', { area: true })}
        </Section>

        <div className="flex flex-col gap-6">
          <Section title="Form">
            {toggle('form.feedbackOpen', 'Feedback open', 'Close to stop accepting new feedback everywhere')}
            {text('form.closedMessage', 'Message when closed', { area: true })}
            <Controller
              control={form.control}
              name="form.duplicateMode"
              render={({ field }) => (
                <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
                  <legend className="px-1 text-sm font-medium">Duplicate submission rule</legend>
                  <p className="text-xs text-muted-foreground">A student is identified by Batch + Website Login Number{form.watch('form.duplicateCompareMobile') ? ' + Mobile Number' : ''}.</p>
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="gap-2">
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="block" /> Block duplicate
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="allow" /> Allow resubmission (latest response per course is counted in reports)
                    </label>
                  </RadioGroup>
                </fieldset>
              )}
            />
            <Controller
              control={form.control}
              name="form.duplicateScope"
              render={({ field }) => (
                <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
                  <legend className="px-1 text-sm font-medium">When blocking, block…</legend>
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="gap-2">
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="course" /> the same course again (student may still submit other courses later)
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="submission" /> any second submission
                    </label>
                  </RadioGroup>
                </fieldset>
              )}
            />
            {toggle('form.duplicateCompareMobile', 'Also compare mobile number', 'Identity = Batch + Website Login Number + Mobile')}
            {toggle('form.allowAdminReset', 'Allow admin reset for a student', 'Enables “Allow resubmission” on the student page')}
            {toggle('form.autosaveEnabled', 'Autosave enabled', 'Unfinished feedback is kept on the student’s phone')}
            {toggle('form.showReviewPage', 'Show review page', 'Summary before final submit')}
            {toggle('form.directFormsEnabled', 'Direct course forms enabled', 'Links like /f/physics')}
            {toggle('form.liveCourseSheetAppend', 'Live-append to separate course sheets', 'Otherwise use “Sync” on Forms & Sheets')}
            {text('form.timezone', 'Timezone', { hint: 'Used for “today”, “this week” and date filters (default Asia/Dhaka)' })}
          </Section>

          <Section title="Google" description="All Google access happens on the server with the service account.">
            {sheets.isLoading && <LoadingBlock rows={2} />}
            {status && (
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-center gap-2">
                  {status.configured && !status.error ? <CheckCircle2 className="size-4 text-success" /> : <CircleAlert className="size-4 text-warning" />}
                  Master sheet:{' '}
                  {status.configured ? (
                    <a className="font-medium text-primary hover:underline" href={status.master_spreadsheet_url} target="_blank" rel="noopener noreferrer">
                      {status.master_title || status.master_spreadsheet_id}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">not connected</span>
                  )}
                  <Badge variant="muted">{status.adapter === 'local' ? 'local dev adapter' : status.auth_mode}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {status.drive_folder_ok ? <CheckCircle2 className="size-4 text-success" /> : <CircleAlert className="size-4 text-warning" />}
                  Drive folder:{' '}
                  {status.drive_folder_id ? (
                    <span>
                      {status.drive_folder_name || status.drive_folder_id} {status.drive_folder_ok === false && '(not accessible)'}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">not set (new sheets go to the service account’s Drive)</span>
                  )}
                </div>
                {status.error && <p className="text-destructive">{status.error}</p>}
              </div>
            )}
            {text('google.driveFolderId', 'Drive folder ID for new spreadsheets (optional)', { hint: 'Overrides GOOGLE_DRIVE_FOLDER_ID. Paste the ID from the folder URL.' })}
            <Button type="button" variant="outline" className="w-fit" onClick={() => test.mutate()} disabled={test.isPending}>
              {test.isPending ? <Loader2 className="animate-spin" /> : <PlugZap />} Test connection
            </Button>
          </Section>

          <Section title="Reports">
            {text('reports.defaultPdfTitle', 'Default PDF title')}
            {text('reports.institutionName', 'Institution name')}
            {toggle('reports.includeLogo', 'Include logo')}
            {toggle('reports.includeComments', 'Include comments')}
            {toggle('reports.includeCharts', 'Include charts')}
          </Section>
        </div>
      </div>
    </form>
  )
}
