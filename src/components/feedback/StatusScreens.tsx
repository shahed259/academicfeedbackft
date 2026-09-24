import type { ReactNode } from 'react'
import { AlertTriangle, Lock, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { BrandLogo } from './BrandLogo'

export function CenteredCard({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-7 text-center shadow-soft">
        <BrandLogo className="mx-auto mb-4 size-20" />
        {icon && <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-muted">{icon}</div>}
        <h1 className="text-xl font-bold">{title}</h1>
        {children && <div className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{children}</div>}
        {action && <div className="mt-6 flex justify-center">{action}</div>}
      </div>
    </main>
  )
}

export function LoadingScreen() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="size-24 rounded-full" />
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="h-4 w-56" />
      <Skeleton className="mt-4 h-12 w-full rounded-xl" />
    </main>
  )
}

export function ErrorScreen({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <CenteredCard
      icon={<AlertTriangle className="size-6 text-warning" />}
      title="ফর্মটি লোড করা যায়নি"
      action={
        onRetry && (
          <Button onClick={onRetry} size="lg">
            <RefreshCw /> আবার চেষ্টা করো
          </Button>
        )
      }
    >
      {message}
    </CenteredCard>
  )
}

export function ClosedScreen({ message }: { message: string }) {
  return (
    <CenteredCard icon={<Lock className="size-6 text-muted-foreground" />} title="Feedback এখন বন্ধ আছে">
      {message}
    </CenteredCard>
  )
}
