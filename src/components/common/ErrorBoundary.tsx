import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface State {
  error: Error | null
}

/** Catches render errors and shows a friendly message — never a raw stack trace. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ui error]', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.fallback) return this.props.fallback
    return <ErrorFallback onRetry={() => window.location.reload()} />
  }
}

export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex min-h-[60dvh] items-center justify-center px-4">
      <div className="max-w-sm rounded-2xl border bg-card p-6 text-center shadow-soft">
        <AlertTriangle className="mx-auto size-8 text-warning" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-bold">Something went wrong</h1>
        <p className="mt-1 text-sm text-muted-foreground">একটি সমস্যা হয়েছে। পেজটি আবার লোড করো। Your saved progress is kept.</p>
        <Button className="mt-5" onClick={onRetry}>
          <RefreshCw /> Reload
        </Button>
      </div>
    </div>
  )
}
