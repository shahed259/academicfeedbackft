import { useState } from 'react'
import { ArrowRight, Clock, History, RotateCcw, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/feedback/BrandLogo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { draftHasProgress, loadDraft } from '@/lib/draft'
import { useFeedback } from '@/store/feedbackStore'

interface WelcomePageProps {
  onStart: () => void
  onResume: (lastStep: string) => void
}

export function WelcomePage({ onStart, onResume }: WelcomePageProps) {
  const { config, mode, formKey, restart, resume } = useFeedback()
  const { general, form } = config.settings
  const [saved] = useState(() => (form.autosaveEnabled ? loadDraft(formKey) : null))
  const [dismissed, setDismissed] = useState(false)
  const showResume = !dismissed && draftHasProgress(saved)

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-primary/10 via-[#26c6e8]/5 to-transparent"
      />
      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-5 pt-10 pb-10 text-center">
        <BrandLogo src={general.logoUrl} className="size-28 drop-shadow-sm sm:size-32" />
        <p className="mt-4 text-sm font-semibold tracking-wide text-primary">{general.siteTitle}</p>
        <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight sm:text-4xl">{general.formTitle}</h1>
        {mode.kind === 'direct' && (
          <Badge variant="brand" className="mt-3 px-3 py-1 text-sm">
            {mode.course.course_name}
          </Badge>
        )}
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">{general.introText}</p>

        {showResume && saved && (
          <div role="region" aria-label="Unfinished feedback" className="mt-7 w-full rounded-2xl border border-primary/25 bg-card p-5 text-left shadow-soft">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <History className="size-5" />
              </span>
              <div>
                <p className="font-semibold">You have an unfinished feedback. Continue?</p>
                <p className="text-sm text-muted-foreground">তোমার আগের অসম্পূর্ণ Feedback সংরক্ষিত আছে। যেখানে থেমেছিলে সেখান থেকে শুরু করবে?</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  restart()
                  setDismissed(true)
                }}
              >
                <RotateCcw /> নতুন করে শুরু
              </Button>
              <Button
                onClick={() => {
                  if (resume()) onResume(saved.lastStep)
                }}
              >
                Continue <ArrowRight />
              </Button>
            </div>
          </div>
        )}

        <div className="mt-8 w-full">
          <Button size="xl" className="w-full text-lg shadow-md shadow-primary/20" onClick={onStart}>
            Start Feedback <ArrowRight />
          </Button>
        </div>

        <div className="mt-6 grid w-full gap-3 text-left sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl bg-card p-4 shadow-soft">
            <Clock className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">আনুমানিক সময়</p>
              <p className="text-sm text-muted-foreground">{general.estimatedTime}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-card p-4 shadow-soft">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">গোপনীয়তা</p>
              <p className="text-sm text-muted-foreground">{general.privacyNote}</p>
            </div>
          </div>
        </div>
      </div>
      <footer className="relative pb-6 text-center text-xs text-muted-foreground">© {general.siteTitle} · Infinity is the limit</footer>
    </main>
  )
}
