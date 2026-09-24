import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { BrandLogo } from './BrandLogo'

interface FlowShellProps {
  stepIndex: number
  stepCount: number
  title: string
  subtitle?: ReactNode
  siteTitle: string
  children: ReactNode
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  busy?: boolean
}

/** Layout for every numbered step: sticky header with progress + sticky action bar. */
export function FlowShell({
  stepIndex,
  stepCount,
  title,
  subtitle,
  siteTitle,
  children,
  onBack,
  onNext,
  nextLabel = 'পরবর্তী ধাপ',
  nextDisabled,
  busy,
}: FlowShellProps) {
  const percent = Math.round(((stepIndex + 1) / stepCount) * 100)
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-3 pb-2">
          <BrandLogo variant="mark" className="size-8" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-muted-foreground">{siteTitle}</p>
            <p className="truncate text-sm font-semibold">{title}</p>
          </div>
          <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            ধাপ {stepIndex + 1}/{stepCount}
          </span>
        </div>
        <div className="mx-auto max-w-2xl px-4 pb-3">
          <Progress value={percent} aria-label={`অগ্রগতি ${percent}%`} />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-32">
        <div className="mb-5">
          <h1 className="text-2xl leading-tight font-bold tracking-tight">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-muted-foreground">{subtitle}</div>}
        </div>
        {children}
      </main>

      {(onBack || onNext) && (
        <nav aria-label="Step navigation" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl gap-3 px-4">
            {onBack && (
              <Button type="button" variant="outline" size="lg" onClick={onBack} disabled={busy} className="px-4">
                <ArrowLeft />
                <span>পেছনে</span>
              </Button>
            )}
            {onNext && (
              <Button type="button" size="lg" className="flex-1" onClick={onNext} disabled={nextDisabled || busy}>
                {busy ? <Loader2 className="animate-spin" /> : null}
                <span>{nextLabel}</span>
                {!busy && <ArrowRight />}
              </Button>
            )}
          </div>
        </nav>
      )}
    </div>
  )
}
